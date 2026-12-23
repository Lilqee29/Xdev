//! XDev-managed Windows RemotePairing. Device identifiers, RSD endpoints and raw
//! subprocess output remain in native memory; the one-time pairing PIN is only
//! exposed through the live status command while pairing.
use serde::Serialize;
use std::{
    io::Read,
    net::IpAddr,
    path::{Path, PathBuf},
    process::{Child, Command, Stdio},
    sync::{atomic::{AtomicBool, Ordering}, mpsc, Arc, Mutex},
    thread,
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};

const PAIR_PORT: &str = "49160";
const PAIR_TIMEOUT: &str = "300";

#[derive(Clone, Debug, PartialEq, Eq)]
pub(crate) enum Target {
    Classic { address: String, port: String },
    Userspace { id: String },
}
impl Target {
    fn append_to(&self, command: &mut Command) {
        match self {
            Self::Classic { address, port } => { command.args(["--rsd", address, port]); },
            Self::Userspace { id } => { command.args(["--remotepairing", "--udid", id]); },
        }
    }
    pub(crate) fn install(&self, artifact: &Path) -> Result<Command, String> {
        let mut cmd = managed_pmd(&["apps", "install"])?;
        cmd.arg(artifact);
        self.append_to(&mut cmd);
        Ok(cmd)
    }
    pub(crate) fn screenshot(&self, path:&Path)->Result<Command,String>{
        let mut cmd=managed_pmd(&["developer","dvt","screenshot"])?;
        cmd.arg(path);self.append_to(&mut cmd);Ok(cmd)
    }
    pub(crate) fn launch(&self, id: &str) -> Result<Command, String> {
        let mut cmd = managed_pmd(&["developer", "dvt", "launch", id])?;
        self.append_to(&mut cmd);
        Ok(cmd)
    }
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct WirelessStatus {
    phase: &'static str,
    message: String,
    pin: Option<String>,
    transport: Option<String>,
    slot: Option<usize>,
    can_reconnect: bool,
}
impl Default for WirelessStatus {
    fn default() -> Self {
        Self { phase: "idle", message: "Ready to discover a paired iPhone.".into(), pin: None, transport: None, slot: None, can_reconnect:false }
    }
}

#[derive(Default)]
struct WirelessInner {
    status: WirelessStatus,
    device_ids: Vec<String>,
    target: Option<Target>,
    last_connected: Option<(String,String)>,
    operation: Option<Arc<AtomicBool>>,
}
#[derive(Default, Clone)]
pub(crate) struct WirelessState(Arc<Mutex<WirelessInner>>);
impl WirelessInner{fn can_reconnect(&self)->bool{self.last_connected.is_some()&&self.operation.is_none()&&self.target.is_none()}}

#[derive(Serialize)]
pub(crate) struct DeviceChoice { slot: usize, label: String }
#[derive(Serialize)]
pub(crate) struct Discovery { devices: Vec<DeviceChoice>, message: String }

fn hide(cmd: &mut Command) {
    #[cfg(windows)] {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x08000000);
    }
    cmd.stdin(Stdio::null()).stdout(Stdio::null()).stderr(Stdio::null());
}
fn associated_python() -> Option<PathBuf> {
    let launcher = crate::windows_tools::pmd_executable();
    if !launcher.is_file() || !launcher.is_absolute() { return None; }
    let scripts = launcher.parent()?;
    // Standard venv: Scripts/python.exe; standard CPython: PythonXYZ/python.exe.
    if let Some(p) = [Some(scripts), scripts.parent()].into_iter().flatten()
        .map(|p| p.join("python.exe")).find(|p| p.is_file()) { return Some(p); }
    // Python --user installs place Scripts in roaming AppData, not beside the
    // interpreter. Accept PATH Python only when its own sysconfig identifies
    // the exact scripts directory used by this CLI.
    let candidate = crate::windows_tools::python_executable();
    if !candidate.is_absolute() || !candidate.is_file() || candidate.components().any(|c| c.as_os_str().to_string_lossy().eq_ignore_ascii_case("WindowsApps")) { return None; }
    let mut cmd = Command::new(&candidate);
    cmd.args(["-I", "-c", "import sysconfig; print(sysconfig.get_path('scripts')); print(sysconfig.get_path('scripts', 'nt_user'))"]);
    let output = crate::device_lab::capture(cmd, Duration::from_secs(5), 4096)?;
    let canonical = scripts.canonicalize().ok()?;
    output.lines().any(|line| Path::new(line.trim()).canonicalize().ok().as_ref() == Some(&canonical)).then_some(candidate)
}
fn configure_pmd(mut cmd: Command, args: &[&str]) -> Command {
    cmd.args(args).env("NO_COLOR", "1").env("PYTHONUNBUFFERED", "1");
    // Prevent ambient selection from silently overriding the explicit transport.
    for name in [
        "PYMOBILEDEVICE3_UDID", "PYMOBILEDEVICE3_TUNNEL", "PYMOBILEDEVICE3_USERSPACE",
        "PYMOBILEDEVICE3_NATIVE", "PYMOBILEDEVICE3_REMOTEPAIRING", "PYMOBILEDEVICE3_REMOTEPAIRING_HOST",
    ] { cmd.env_remove(name); }
    hide(&mut cmd);
    cmd
}
pub(crate) fn pmd(args: &[&str]) -> Command {
    // Read-only compatibility probe may use a launcher. Never use an unrelated
    // interpreter, nor use the wrapper for controlled long-lived operations.
    let cmd = if let Some(python) = associated_python() {
        let mut cmd = Command::new(python);
        cmd.args(["-m", "pymobiledevice3"]);
        cmd
    } else { Command::new(crate::windows_tools::pmd_executable()) };
    configure_pmd(cmd, args)
}
fn managed_pmd(args: &[&str]) -> Result<Command, String> {
    let python = associated_python().ok_or("Cannot locate the Python interpreter belonging to the Windows device CLI. Use a standard Python or XDev-managed installation.")?;
    // Launch the interpreter itself, not the pip-generated Windows launcher:
    // killing the latter can strand the Python tunnel child process.
    let mut cmd = Command::new(python);
    cmd.args(["-m", "pymobiledevice3"]);
    Ok(configure_pmd(cmd, args))
}

fn valid_id(id: &str) -> bool {
    (16..=64).contains(&id.len()) && id.as_bytes()[0].is_ascii_hexdigit()
        && id.bytes().all(|b| b.is_ascii_hexdigit() || b == b'-')
}

fn parse_discovery(text: &str) -> Option<Vec<String>> {
    let doc: serde_json::Value = serde_json::from_str(text).ok()?;
    let wifi = doc.get("wifi")?.as_array()?;
    let mut ids = Vec::new();
    for row in wifi.iter().take(128) {
        if let Some(id) = row.get("identifier").and_then(|v| v.as_str()).filter(|id| valid_id(id)) {
            if !ids.iter().any(|existing: &String| existing.eq_ignore_ascii_case(id)) {
                ids.push(id.to_owned());
            }
        }
    }
    Some(ids)
}

fn parse_pin(line: &str) -> Option<String> {
    let value = line.trim().strip_prefix("Enter this code on your device: ")?;
    (value.len() == 6 && value.bytes().all(|b| b.is_ascii_digit())).then(|| value.to_owned())
}
fn parse_endpoint(line: &str) -> Option<Target> {
    let mut parts = line.split_whitespace();
    let address = parts.next()?.parse::<IpAddr>().ok()?;
    let port = parts.next()?.parse::<u16>().ok()?;
    if parts.next().is_some() || !matches!(address, IpAddr::V6(_)) || port == 0 { return None; }
    Some(Target::Classic { address: address.to_string(), port: port.to_string() })
}

// Stream bounded lines without reading an unlimited amount into memory. Drop
// overflow lines instead of exposing arbitrary process output to the renderer.
pub(crate) fn lines(mut reader: impl Read + Send + 'static, tx: mpsc::SyncSender<String>) {
    thread::spawn(move || {
        let mut chunk = [0u8; 1024];
        let mut line = Vec::new();
        let mut overflow = false;
        while let Ok(n) = reader.read(&mut chunk) {
            if n == 0 { break; }
            for b in &chunk[..n] {
                if *b == b'\n' || *b == b'\r' {
                    if !overflow && !line.is_empty() {
                        if let Ok(value) = String::from_utf8(std::mem::take(&mut line)) {
                            let _ = tx.send(value);
                        }
                    }
                    line.clear(); overflow = false;
                } else if line.len() >= 8192 { overflow = true; }
                else if !overflow { line.push(*b); }
            }
        }
        if !overflow && !line.is_empty() {
            if let Ok(value) = String::from_utf8(line) { let _ = tx.send(value); }
        }
    });
}
pub(crate) fn spawn_logged(mut cmd: Command) -> std::io::Result<(Child, mpsc::Receiver<String>)> {
    cmd.stdout(Stdio::piped()).stderr(Stdio::piped());
    let mut child = cmd.spawn()?;
    let (tx, rx) = mpsc::sync_channel(256);
    if let Some(out) = child.stdout.take() { lines(out, tx.clone()); }
    if let Some(err) = child.stderr.take() { lines(err, tx); }
    Ok((child, rx))
}
fn stop_child(child: &mut Child) {
    let _ = child.kill();
    let _ = child.wait();
}
fn set_phase(state: &WirelessState, phase: &'static str, message: impl Into<String>) {
    if let Ok(mut inner) = state.0.lock() {
        inner.status.phase = phase; inner.status.message = message.into(); inner.status.pin = None;
    }
}
fn finish(state: &WirelessState, phase: &'static str, message: impl Into<String>) {
    if let Ok(mut inner) = state.0.lock() {
        inner.operation = None;
        inner.target = None;
        inner.status.phase = phase;
        inner.status.message = message.into();
        inner.status.pin = None; inner.status.transport = None; inner.status.slot = None;
    }
}

fn blocking_operation(state: &WirelessState, phase: &'static str, msg: &str) -> Result<Arc<AtomicBool>, String> {
    if !cfg!(windows) { return Err("Wireless integration requires Windows.".into()); }
    if associated_python().is_none() {
        return Err("Cannot locate Python next to the native Windows device CLI. Use standard Python or XDev-managed installation so XDev can safely stop the child process.".into());
    }
    let mut inner = state.0.lock().map_err(crate::lock_error)?;
    if inner.operation.is_some() || inner.target.is_some() { return Err("Disconnect or finish the existing wireless operation first.".into()); }
    let cancel = Arc::new(AtomicBool::new(false));
    inner.operation = Some(cancel.clone());
    inner.status = WirelessStatus { phase, message: msg.into(), ..WirelessStatus::default() };
    Ok(cancel)
}

#[tauri::command]
pub(crate) fn wireless_status(state: tauri::State<'_, WirelessState>) -> Result<WirelessStatus, String> {
    let inner=state.0.lock().map_err(crate::lock_error)?;
    let mut status=inner.status.clone();
    status.can_reconnect=inner.can_reconnect();
    Ok(status)
}

#[tauri::command]
pub(crate) async fn wireless_discover(state: tauri::State<'_, WirelessState>, session: tauri::State<'_, crate::SharedState>) -> Result<Discovery, String> {
    let shared = state.inner().clone();
    let cancel = {
        let guard = session.0.lock().map_err(crate::lock_error)?;
        if guard.active() { return Err("Finish or stop the active project command before discovery.".into()); }
        blocking_operation(&shared, "discovering", "Looking for paired devices on Wi-Fi.")?
    };
    tauri::async_runtime::spawn_blocking(move || {
        let output = managed_pmd(&["remote", "browse", "--timeout", "4"]).ok()
            .and_then(|cmd| crate::device_lab::capture(cmd, Duration::from_secs(30), 256 * 1024));
        let ids = output.as_deref().and_then(parse_discovery);
        let mut inner = shared.0.lock().map_err(crate::lock_error)?;
        inner.operation = None;
        if cancel.load(Ordering::Relaxed) {
            inner.device_ids.clear();
            inner.status = WirelessStatus::default();
            return Err("Discovery cancelled.".into());
        }
        let Some(ids) = ids else {
            inner.device_ids.clear();
            inner.status.phase = "failed";
            inner.status.message = "Wireless discovery failed. Check native pymobiledevice3, Wi-Fi and Developer Mode.".into();
            return Err(inner.status.message.clone());
        };
        let devices = ids.iter().enumerate().map(|(slot, _)| DeviceChoice { slot, label: format!("Paired device {}", slot + 1) }).collect::<Vec<_>>();
        let msg = if devices.is_empty() { "No paired devices found. Unlock the iPhone, check Wi-Fi, or pair first." } else { "Choose your paired device. Duplicate network addresses are grouped." };
        inner.device_ids = ids;
        inner.status = WirelessStatus { message: msg.into(), ..WirelessStatus::default() };
        Ok(Discovery { devices, message: msg.into() })
    }).await.map_err(|_| "Wireless discovery worker ended.".to_owned())?
}

// Fixed, uniquely named inbound rule, only with explicit authorization and only
// on Private wireless interfaces / LocalSubnet. No elevation, public rule,
// execution policy changes, broad firewall changes or user input interpolation.
fn firewall(name: &str, add: bool) -> bool {
    let mut cmd = Command::new("powershell.exe");
    cmd.args(["-NoLogo", "-NoProfile", "-NonInteractive", "-Command"]);
    let script = if add {
        "$ErrorActionPreference='Stop'; New-NetFirewallRule -Name $env:XDEV_PAIR_RULE -DisplayName 'XDev temporary pairing' -Direction Inbound -Action Allow -Protocol TCP -LocalPort 49160 -Profile Private -InterfaceType Wireless -RemoteAddress LocalSubnet | Out-Null"
    } else {
        "$ErrorActionPreference='Stop'; Get-NetFirewallRule -Name $env:XDEV_PAIR_RULE -ErrorAction SilentlyContinue | Remove-NetFirewallRule; if (Get-NetFirewallRule -Name $env:XDEV_PAIR_RULE -ErrorAction SilentlyContinue) { throw 'Cleanup failed' }"
    };
    cmd.arg(script).env("XDEV_PAIR_RULE", name); hide(&mut cmd);
    crate::xtool::probe(cmd, Duration::from_secs(12))
}
fn rule_name() -> String {
    format!("XDevPairing-{}-{}", std::process::id(), SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_nanos())
}

fn do_pair(state: WirelessState, cancel: Arc<AtomicBool>, allow_firewall: bool) {
    let rule = allow_firewall.then(rule_name);
    if let Some(name) = &rule {
        if !firewall(name, true) {
            let removed = firewall(name, false);
            finish(&state, "failed", if removed { "Could not create the temporary firewall rule. Run XDev as Administrator or pair without the rule." } else { "Firewall rule setup failed; cleanup could not be verified. Check Windows Defender Firewall for XDev temporary pairing rules." });
            return;
        }
    }
    let result = (|| {
        if cancel.load(Ordering::Relaxed) { return ("idle", "Pairing cancelled."); }
        let Ok(cmd) = managed_pmd(&["remote", "pair-host", "--name", "XDev", "--port", PAIR_PORT, "--timeout", PAIR_TIMEOUT]) else {
            return ("failed", "Could not locate the native Python device tools. Check Setup.");
        };
        let Ok((mut child, rx)) = spawn_logged(cmd) else {
            return ("failed", "Could not start pairing. Install/update native pymobiledevice3.");
        };
        let deadline = Instant::now() + Duration::from_secs(315);
        let mut completed = false;
        let observe = |line: &str, completed: &mut bool| {
            if line.trim() == "Paired with device:" { *completed = true; }
            if let Some(pin) = parse_pin(line) {
                if let Ok(mut inner) = state.0.lock() {
                    if cancel.load(Ordering::Relaxed) { return; }
                    inner.status.pin = Some(pin);
                    inner.status.message = "Enter the one-time code on your iPhone.".into();
                }
            }
        };
        loop {
            for _ in 0..256 {
                if let Ok(line) = rx.try_recv() { observe(&line, &mut completed); } else { break; }
            }
            if cancel.load(Ordering::Relaxed) || Instant::now() >= deadline {
                stop_child(&mut child);
                return ("idle", "Pairing cancelled or timed out. Try again on your private Wi-Fi.");
            }
            match child.try_wait() {
                Ok(Some(exit)) => {
                    let until = Instant::now() + Duration::from_millis(200);
                    while Instant::now() < until {
                        if let Ok(line) = rx.recv_timeout(Duration::from_millis(20)) { observe(&line, &mut completed); }
                    }
                    return if exit.success() && completed { ("paired", "Pairing completed. Refresh paired devices.") } else { ("failed", "Pairing did not complete. Check same Wi-Fi, Developer Mode and the temporary firewall option.") };
                }
                Ok(None) => thread::sleep(Duration::from_millis(70)),
                Err(_) => { stop_child(&mut child); return ("failed", "Pairing process could not be monitored."); }
            }
        }
    })();
    // Never hold or expose a PIN after pairing ends, including firewall cleanup.
    set_phase(&state, "pairing", "Pairing process ended; cleaning up.");
    if let Some(name) = rule {
        if !firewall(&name, false) {
            finish(&state, "failed", "Pairing stopped, but firewall cleanup failed. Remove XDev temporary pairing rules using Windows Defender Firewall.");
            return;
        }
    }
    finish(&state, result.0, result.1);
}

#[tauri::command]
pub(crate) fn wireless_pair(state: tauri::State<'_, WirelessState>, session: tauri::State<'_, crate::SharedState>, allow_firewall: bool) -> Result<crate::Outcome, String> {
    let guard = session.0.lock().map_err(crate::lock_error)?;
    if guard.active() { return Err("Finish or stop the active project command before pairing.".into()); }
    let shared = state.inner().clone();
    let cancel = blocking_operation(&shared, "pairing", "On iPhone, open Settings > Developer > Paired Macs, tap XDev and choose Pair.")?;
    thread::spawn(move || do_pair(shared, cancel, allow_firewall));
    Ok(crate::outcome(true, "Pairing started. Keep XDev open."))
}

pub(crate) fn probe_target(target: &Target) -> bool {
    let Ok(mut cmd) = managed_pmd(&["developer", "dvt", "device-information"]) else { return false; };
    target.append_to(&mut cmd);
    crate::device_lab::capture(cmd, Duration::from_secs(25), 1024 * 1024)
        .and_then(|s| serde_json::from_str::<serde_json::Value>(&s).ok())
        .is_some_and(|v| v.get("hardware").is_some())
}

fn do_connect(state: WirelessState, cancel: Arc<AtomicBool>, id: String, transport: String) {
    let mut tunnel = None;
    let target = if transport == "userspace" {
        Target::Userspace { id:id.clone() }
    } else {
        let Ok(cmd) = managed_pmd(&["remote", "start-tunnel", "-t", "wifi", "--udid", &id, "--script-mode"]) else {
            finish(&state, "failed", "Could not locate the native Python device tools. Check Setup.");
            return;
        };
        let Ok((mut child, rx)) = spawn_logged(cmd) else {
            finish(&state, "failed", "Could not start classic tunnel. Check native pymobiledevice3 and run XDev as Administrator.");
            return;
        };
        let deadline = Instant::now() + Duration::from_secs(50);
        let target = loop {
            if cancel.load(Ordering::Relaxed) || Instant::now() >= deadline { break None; }
            if let Ok(line) = rx.recv_timeout(Duration::from_millis(100)) {
                if let Some(target) = parse_endpoint(&line) { break Some(target); }
            }
            if !matches!(child.try_wait(), Ok(None)) { break None; }
        };
        let Some(target) = target else {
            stop_child(&mut child);
            finish(&state, if cancel.load(Ordering::Relaxed) { "idle" } else { "failed" }, "No classic tunnel established. Check same Wi-Fi and run XDev as Administrator. Stop any previous manually opened tunnel before retrying; pairing is not automatically repeated.");
            return;
        };
        tunnel = Some(child);
        target
    };
    set_phase(&state, "connecting", "Wireless transport selected. Verifying developer services on your iPhone…");
    let confirmed = !cancel.load(Ordering::Relaxed) && probe_target(&target);
    if cancel.load(Ordering::Relaxed) || !confirmed {
        if let Some(mut child) = tunnel { stop_child(&mut child); }
        finish(&state, if cancel.load(Ordering::Relaxed) { "idle" } else { "failed" },
            "Developer services were not confirmed. Unlock your iPhone and retry; classic mode requires Administrator.");
        return;
    }
    let published = if let Ok(mut inner) = state.0.lock() {
        if cancel.load(Ordering::Relaxed) { false } else {
            inner.target = Some(target.clone());
            inner.last_connected=Some((id.clone(),transport.clone()));
            inner.status.phase = "connected";
            inner.status.message = if transport == "classic" {
                "Classic TCP tunnel and developer services confirmed. Keep XDev open."
            } else {
                "Userspace developer services verified. Each operation reconnects on demand."
            }.into();
            if tunnel.is_none() { inner.operation = None; }
            true
        }
    } else { false };
    if !published {
        if let Some(mut child) = tunnel { stop_child(&mut child); }
        finish(&state, "idle", "Wireless connection cancelled.");
        return;
    }
    if let Some(mut child) = tunnel {
        loop {
            if cancel.load(Ordering::Relaxed) {
                stop_child(&mut child);
                finish(&state, "idle", "Wireless tunnel stopped.");
                return;
            }
            if !matches!(child.try_wait(), Ok(None)) {
                stop_child(&mut child);
                finish(&state, "failed", "Wireless tunnel disconnected. Refresh and connect again.");
                return;
            }
            thread::sleep(Duration::from_millis(150));
        }
    }
}

#[tauri::command]
pub(crate) fn wireless_connect(state: tauri::State<'_, WirelessState>, session: tauri::State<'_, crate::SharedState>, slot: usize, transport: String) -> Result<crate::Outcome, String> {
    let guard = session.0.lock().map_err(crate::lock_error)?;
    if guard.active() { return Err("Finish or stop the active project command before connecting.".into()); }
    if !matches!(transport.as_str(), "classic" | "userspace") { return Err("Choose a supported wireless transport.".into()); }
    let shared = state.inner().clone();
    let cancel = blocking_operation(&shared, "connecting", "Establishing developer services over Wi-Fi.")?;
    let id = {
        let mut inner = shared.0.lock().map_err(crate::lock_error)?;
        let Some(id) = inner.device_ids.get(slot).cloned() else {
            inner.operation = None;
            inner.status = WirelessStatus::default();
            return Err("Refresh paired devices and select one.".into());
        };
        inner.status.slot = Some(slot);
        inner.status.transport = Some(transport.clone());
        id
    };
    thread::spawn(move || do_connect(shared, cancel, id, transport));
    Ok(crate::outcome(true, "Wireless connection started."))
}

// A reconnect uses only the last verified device and transport from this
// process. Never silently choose another discovered phone or initiate pairing.
#[tauri::command]
pub(crate) fn wireless_reconnect(state:tauri::State<'_,WirelessState>,session:tauri::State<'_,crate::SharedState>)->Result<crate::Outcome,String>{
    let guard=session.0.lock().map_err(crate::lock_error)?;
    if guard.active(){return Err("Finish or stop the active project command before reconnecting.".into());}
    let shared=state.inner().clone();
    let (id,transport)=shared.0.lock().map_err(crate::lock_error)?.last_connected.clone().ok_or("No previously verified device in this XDev session. Discover and connect first.")?;
    let cancel=blocking_operation(&shared,"connecting","Reconnecting to the last verified iPhone…")?;
    {
        let mut inner=shared.0.lock().map_err(crate::lock_error)?;
        inner.status.transport=Some(transport.clone());
    }
    thread::spawn(move||do_connect(shared,cancel,id,transport));
    Ok(crate::outcome(true,"Reconnect started. Existing pairing is reused."))
}
pub(crate) fn ready_for_other_run(state: &WirelessState) -> Result<(), String> {
    let inner = state.0.lock().map_err(crate::lock_error)?;
    if inner.operation.is_some() && inner.status.phase != "connected" { return Err("Wait for the wireless operation to finish, or disconnect in Settings first.".into()); }
    Ok(())
}
pub(crate) fn connected_target(state: &WirelessState) -> Result<Target, String> {
    let inner = state.0.lock().map_err(crate::lock_error)?;
    if inner.status.phase != "connected" { return Err("Connect a paired wireless device in Settings first.".into()); }
    inner.target.clone().ok_or_else(|| "No wireless target is available.".into())
}
// Only invalidate the exact target that failed verification; do not touch a
// different newly connected device. The previously verified selection survives.
pub(crate) fn invalidate_target(state:&WirelessState,target:&Target){
    if let Ok(mut inner)=state.0.lock(){
        if inner.target.as_ref()!=Some(target){return;}
        inner.target=None;
        inner.status.phase="failed";
        inner.status.message="Developer services stopped responding. Reconnect the last device or discover again.".into();
        if let Some(cancel)=&inner.operation{cancel.store(true,Ordering::Relaxed);}
    }
}
fn cancel_operation(state: &WirelessState) {
    if let Ok(mut inner) = state.0.lock() {
        inner.status.pin = None; inner.target = None;
        if let Some(cancel) = &inner.operation {
            cancel.store(true, Ordering::Relaxed);
            inner.status.message = "Stopping wireless operation…".into();
        } else {
            inner.status = WirelessStatus::default();
        }
    }
}
#[tauri::command]
pub(crate) fn wireless_disconnect(state: tauri::State<'_, WirelessState>, session: tauri::State<'_, crate::SharedState>) -> Result<crate::Outcome, String> {
    let guard = session.0.lock().map_err(crate::lock_error)?;
    if guard.active() { return Err("Finish or stop the active project command before disconnecting.".into()); }
    cancel_operation(&state);
    Ok(crate::outcome(true, "Disconnect requested."))
}
pub(crate) fn shutdown(state: &WirelessState) {
    cancel_operation(state);
    // Allow normal shutdown to remove any temporary firewall rule before the
    // process exits. An OS crash or forced termination cannot guarantee cleanup.
    let deadline = Instant::now() + Duration::from_secs(30);
    while Instant::now() < deadline {
        if state.0.lock().map(|s| s.operation.is_none()).unwrap_or(true) { break; }
        thread::sleep(Duration::from_millis(100));
    }
}

// Use only the artifact expressly reported by this successful xtool build.
// This avoids selecting an unrelated IPA already lying around in the folder.
pub(crate) fn artifact_name(line: &str) -> Option<String> {
    let path = line.trim().strip_prefix("Wrote to ")?;
    let (parent, name) = path.rsplit_once('/')?;
    if !parent.ends_with("/xtool") || !name.ends_with(".ipa") || name.len() > 200
        || name.starts_with('.') || name.chars().any(|c| c.is_control() || matches!(c, '\\' | ':')) { return None; }
    Some(name.into())
}
pub(crate) fn artifact_path(root: &Path, name: &str) -> Option<PathBuf> {
    if artifact_name(&format!("Wrote to /xtool/{name}")).as_deref() != Some(name) { return None; }
    let dir = root.join("xtool");
    let file = dir.join(name);
    let meta = std::fs::symlink_metadata(&file).ok()?;
    if !meta.is_file() || meta.file_type().is_symlink() || meta.len() == 0 { return None; }
    if dir.canonicalize().ok()? != dir || file.canonicalize().ok()? != file { return None; }
    Some(file)
}
pub(crate) fn valid_bundle_id(value: &str) -> bool {
    !value.is_empty() && value.len() <= 255 && value.split('.').all(|segment|
        !segment.is_empty() && segment.as_bytes()[0].is_ascii_alphanumeric() &&
        segment.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-'))
        && value.contains('.')
}

// Read only the top-level app's Info.plist from the newly built signed IPA;
// never extract files or guess an ID from the source project. Python's standard
// library is already a prerequisite of pymobiledevice3.
pub(crate) fn bundle_id(artifact: &Path) -> Option<String> {
    const SCRIPT: &str = r#"import sys, zipfile, plistlib
with zipfile.ZipFile(sys.argv[1]) as z:
    matches = [i for i in z.infolist() if len(i.filename.split('/')) == 3 and i.filename.startswith('Payload/') and i.filename.split('/')[1].endswith('.app') and i.filename.endswith('/Info.plist')]
    if len(matches) != 1 or matches[0].file_size > 1048576:
        sys.exit(1)
    value = plistlib.loads(z.read(matches[0])).get('CFBundleIdentifier')
    if not isinstance(value, str):
        sys.exit(1)
    print(value)
"#;
    let mut cmd = Command::new(associated_python()?);
    cmd.args(["-I", "-c", SCRIPT]).arg(artifact);
    hide(&mut cmd);
    let output = crate::device_lab::capture(cmd, Duration::from_secs(5), 512)?;
    let id = output.trim();
    valid_bundle_id(id).then(|| id.to_owned())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn reconnect_only_for_previously_verified_idle_target(){
        let mut inner=WirelessInner::default();assert!(!inner.can_reconnect());
        inner.last_connected=Some(("AAAAAAAA12345678".into(),"classic".into()));assert!(inner.can_reconnect());
        inner.operation=Some(Arc::new(AtomicBool::new(false)));assert!(!inner.can_reconnect());
        inner.operation=None;inner.target=Some(Target::Userspace{id:"AAAAAAAA12345678".into()});assert!(!inner.can_reconnect());
    }
    #[test] fn groups_duplicate_addresses_and_rejects_unknown_rows() {
        let input = r#"{"usb": [{"identifier":"FFFFFFFFFFFFFFFF"}], "wifi":[{"identifier":"AAAAAAAA-12345678","address":"192.168.1.1"},{"identifier":"aaaaaaaa-12345678","address":"::1"},{"identifier":"bad --flag"},{"identifier":"BBBBBBBB12345678"}]}"#;
        assert_eq!(parse_discovery(input).unwrap(), ["AAAAAAAA-12345678", "BBBBBBBB12345678"]);
        assert!(parse_discovery("[]").is_none());
    }
    #[test] fn only_accepts_strict_pin_and_endpoint() {
        assert_eq!(parse_pin("  Enter this code on your device: 001234").as_deref(), Some("001234"));
        assert!(parse_pin("Enter this code on your device: 123456 extra").is_none());
        assert!(parse_pin("secret: 123456").is_none());
        assert!(matches!(parse_endpoint("fd00::1 1234"), Some(Target::Classic{..})));
        assert!(parse_endpoint("fd00::1 0").is_none());
        assert!(parse_endpoint("fd00::1 1234 --other").is_none());
    }
    #[test] fn artifact_and_bundle_names_are_confined() {
        assert_eq!(artifact_name("Wrote to /mnt/c/project/xtool/My App.ipa").as_deref(), Some("My App.ipa"));
        assert!(artifact_name("Wrote to /other/secret.ipa").is_none());
        assert!(artifact_name("Wrote to /xtool/../secret.ipa").is_none());
        assert!(!valid_bundle_id("com.example.app -bad"));
        assert!(!valid_bundle_id("com..app"));
        assert!(valid_bundle_id("com.example.App"));
        let t = tempfile::tempdir().unwrap();
        let root = t.path().canonicalize().unwrap();
        std::fs::create_dir(root.join("xtool")).unwrap();
        std::fs::write(root.join("xtool/Test.ipa"), b"ipa").unwrap();
        assert!(artifact_path(&root, "Test.ipa").is_some());
        assert!(artifact_path(&root, "../Test.ipa").is_none());
    }
}
