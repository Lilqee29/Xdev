//! Verified upstream xtool staging and separately confirmed, no-overwrite per-user activation.
use reqwest::{blocking::Client, redirect::Policy, Url};
use semver::Version;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::{
    fs::{self, File}, io::{self, Read, Write}, path::{Path, PathBuf},
    process::{Command, Stdio}, sync::{atomic::{AtomicBool, Ordering}, mpsc, Mutex},
    thread, time::{Duration, Instant},
};
use tauri::{AppHandle, Emitter, State};
use tauri_plugin_dialog::DialogExt;

const LATEST_URL: &str = "https://api.github.com/repos/xtool-org/xtool/releases/latest";
const MAX_METADATA: u64 = 1_048_576;
const MAX_APPIMAGE: u64 = 512 * 1_048_576;
const PROBE_TIMEOUT: Duration = Duration::from_secs(8);
static STAGING: AtomicBool = AtomicBool::new(false);
static SETUP_CONSOLE: AtomicBool = AtomicBool::new(false);
// Only a successful native download/reuse can authorize activation. No path or hash is accepted from IPC.
static PENDING: Mutex<Option<PendingInstall>> = Mutex::new(None);
struct PendingInstall { path: PathBuf, distro: String, checksum: String, size: u64 }

fn wsl_capture(distro: Option<&str>, args: &[&str], timeout: Duration, cap: usize) -> Option<String> {
    let mut cmd=Command::new("wsl.exe");
    if let Some(distro)=distro {cmd.args(["--distribution",distro]);}
    cmd.arg("--exec").args(args);
    crate::device_lab::capture(cmd,timeout,cap)
}
fn selected_distro(project: Option<&Path>) -> Result<String,String>{
    let target=project.and_then(Path::to_str).and_then(|p|crate::xtool::wsl_target(p).ok());
    let name=wsl_capture(target.as_ref().and_then(|t|t.distribution.as_deref()),&["printenv","WSL_DISTRO_NAME"],PROBE_TIMEOUT,512)
        .ok_or("Could not identify the active WSL distribution. Start Ubuntu and rescan.")?;
    let name=name.trim();
    if name.is_empty()||name.len()>128||name.starts_with('-')||name.chars().any(|c|c.is_control()||matches!(c,'/'|'\\'|':')){
        return Err("Unsupported WSL distribution name.".into());
    }
    Ok(name.into())
}
fn remember_install(path:&Path, distro:Option<&str>, asset:&VerifiedAsset)->Result<(),String>{
    if let Some(distro)=distro{
        let mut pending=PENDING.lock().map_err(crate::lock_error)?;
        *pending=Some(PendingInstall{path:path.to_path_buf(),distro:distro.into(),checksum:asset.sha256.clone(),size:asset.size});
    }
    Ok(())
}

// Fixed Python program: copy only the verified payload to the WSL user's local bin.
// A same-directory temporary file + exclusive hard link prevents clobbering even on a race.
// It never reads auth data or modifies PATH/shell profiles, and refuses root.
const ACTIVATE_SCRIPT:&str=include_str!("activate_xtool.py");

#[tauri::command]
pub(crate) async fn activate_xtool(state:State<'_,crate::SharedState>,confirmed:bool)->Result<crate::Outcome,String>{
    if !cfg!(windows)||!confirmed{return Err("Confirm the verified WSL installation first.".into());}
    if state.0.lock().map_err(crate::lock_error)?.job.is_some(){return Err("Finish the active build before changing the toolchain.".into());}
    let guard=StageGuard::acquire()?;
    tauri::async_runtime::spawn_blocking(move||{
        let _guard=guard;
        let pending=PENDING.lock().map_err(crate::lock_error)?.take().ok_or("Fetch or reverify xtool in Setup before activating it.")?;
        let path=pending.path.to_str().ok_or("Unsupported download path.")?;
        let target=crate::xtool::wsl_target(path)?;
        if target.distribution.as_ref().is_some_and(|d|!d.eq_ignore_ascii_case(&pending.distro)){
            return Err("The download is inside a different WSL distribution. Choose a Windows drive folder instead.".into());
        }
        let source=if target.distribution.is_some(){target.directory}else{
            wsl_capture(Some(&pending.distro),&["wslpath","-a","-u",&target.directory],PROBE_TIMEOUT,8192)
                .ok_or("Could not translate the downloaded file into WSL. Choose a local Windows drive folder.")?.trim().to_owned()
        };
        if !source.starts_with('/')||source.chars().any(|c|c.is_control()){return Err("Unsupported WSL download path.".into());}
        let size=pending.size.to_string();
        let result=wsl_capture(Some(&pending.distro),&["python3","-I","-c",ACTIVATE_SCRIPT,&source,&pending.checksum,&size],Duration::from_secs(180),256)
            .ok_or("Activation could not finish. Check Python 3 and available WSL disk space, then rescan. Re-fetch to verify the file again if necessary.")?;
        match result.trim(){
            "EXISTS"=>Ok(crate::outcome(false,"An xtool executable or destination already exists. Nothing was replaced. Rescan or check its PATH.")),
            "ROOT"=>Ok(crate::outcome(false,"WSL is running as root. Use your normal Linux account; XDev does not install as root.")),
            "UNSAFE"=>Ok(crate::outcome(false,"The selected source or destination failed safety checks. No executable was installed.")),
            "INSTALLED"=>{
                let program=crate::xtool::resolve_xtool(Some(&pending.distro));
                let ready=wsl_capture(Some(&pending.distro),&[&program,"--help"],PROBE_TIMEOUT,65536).is_some();
                Ok(crate::outcome(ready,if ready{"xtool installed and XDev verified its help command. Continue to SDK and signing setup. Your own shell may still need a PATH refresh."}else{"xtool installed in ~/.local/bin but the command is not yet available or functional. Restart WSL or follow the PATH and AppImage troubleshooting guide."}))
            },
            _=>Err("Unexpected activation result. Rescan before retrying.".into())
        }
    }).await.map_err(|_|"Activation worker ended.".to_owned())?
}


struct StageGuard;
impl StageGuard {
    fn acquire() -> Result<Self, String> {
        STAGING.compare_exchange(false, true, Ordering::AcqRel, Ordering::Acquire)
            .map(|_| Self).map_err(|_| "An xtool staging request is already in progress.".into())
    }
}
impl Drop for StageGuard { fn drop(&mut self) { STAGING.store(false, Ordering::Release); } }

#[derive(Serialize)]
pub(crate) struct StageResult {
    state: &'static str,
    message: &'static str,
    path: Option<String>,
    version: Option<String>,
    sha256: Option<String>,
}
#[derive(Clone, Serialize)]
struct StageProgress { received: u64, total: u64 }

impl StageResult {
    fn without_file(state: &'static str, message: &'static str) -> Self {
        Self { state, message, path: None, version: None, sha256: None }
    }
    fn file(state: &'static str, message: &'static str, path: &Path, asset: &VerifiedAsset) -> Self {
        Self { state, message, path: Some(path.to_string_lossy().to_string()),
            version: Some(asset.version.to_string()), sha256: Some(asset.sha256.clone()) }
    }
}

#[derive(Deserialize)]
struct Release {
    tag_name: String,
    draft: bool,
    prerelease: bool,
    assets: Vec<ReleaseAsset>,
}
#[derive(Deserialize)]
struct ReleaseAsset {
    name: String,
    browser_download_url: String,
    size: u64,
    digest: Option<String>,
}
#[derive(Debug)]
struct VerifiedAsset { version: Version, filename: String, url: String, size: u64, sha256: String }

fn architecture(raw: &str) -> Option<&'static str> {
    match raw.trim() { "x86_64" => Some("x86_64"), "aarch64" => Some("aarch64"), _ => None }
}

fn release_asset(bytes: &[u8], arch: &str) -> Result<VerifiedAsset, String> {
    // The architecture is supplied by our native environment probe, never the renderer.
    let arch = architecture(arch).ok_or("Unsupported architecture for an xtool AppImage.")?;
    if bytes.len() as u64 > MAX_METADATA { return Err("GitHub release metadata exceeded its size limit.".into()); }
    let release: Release = serde_json::from_slice(bytes).map_err(|_| "Unexpected GitHub release metadata.")?;
    if release.draft || release.prerelease || release.tag_name.len() > 80 {
        return Err("GitHub did not return a stable published xtool release.".into());
    }
    let tag = release.tag_name.as_str();
    let version = Version::parse(tag.strip_prefix('v').unwrap_or(tag))
        .map_err(|_| "Unexpected xtool release version.")?;
    // Require canonical stable SemVer, with no build metadata or prerelease strings in paths.
    if !version.pre.is_empty() || !version.build.is_empty()
        || (tag != version.to_string() && tag != format!("v{version}")) {
        return Err("Unexpected xtool stable release tag.".into());
    }
    let name = format!("xtool-{arch}.AppImage");
    let mut matching = release.assets.iter().filter(|asset| asset.name == name);
    let asset = matching.next().ok_or("The latest stable release has no AppImage for this architecture.")?;
    if matching.next().is_some() { return Err("GitHub returned duplicate matching AppImages.".into()); }
    let url = format!("https://github.com/xtool-org/xtool/releases/download/{tag}/{name}");
    if asset.browser_download_url != url || asset.size == 0 || asset.size > MAX_APPIMAGE {
        return Err("AppImage release URL or declared size failed validation.".into());
    }
    let digest = asset.digest.as_deref().and_then(|d| d.strip_prefix("sha256:"))
        .filter(|d| d.len() == 64 && d.bytes().all(|c| c.is_ascii_hexdigit()))
        .ok_or("This release has no valid SHA-256 metadata. XDev will not download an unverified AppImage.")?;
    Ok(VerifiedAsset { filename: format!("xtool-{version}-{arch}.AppImage"), version,
        url, size: asset.size, sha256: digest.to_ascii_lowercase() })
}

fn asset_redirect(url: &Url) -> bool {
    url.scheme() == "https" && url.username().is_empty() && url.password().is_none()
        && url.port().is_none() && matches!(url.host_str(), Some("release-assets.githubusercontent.com" | "objects.githubusercontent.com" | "github-releases.githubusercontent.com"))
}

fn release_metadata(arch: &str) -> Result<VerifiedAsset, String> {
    let client = Client::builder().https_only(true).no_proxy().redirect(Policy::none())
        .connect_timeout(Duration::from_secs(8)).timeout(Duration::from_secs(20))
        .build().map_err(|_| "Could not initialize the HTTPS release check.")?;
    let response = client.get(LATEST_URL).header("User-Agent", "XDev-setup")
        .header("Accept", "application/vnd.github+json").header("X-GitHub-Api-Version", "2022-11-28")
        .send().map_err(|_| "GitHub could not be reached. Check the connection and retry.")?;
    if response.status().as_u16() != 200 {
        return Err("GitHub did not return the latest stable xtool release. Try again later.".into());
    }
    if response.content_length().is_some_and(|len| len > MAX_METADATA) {
        return Err("GitHub release metadata exceeded its size limit.".into());
    }
    let mut bytes = Vec::new();
    response.take(MAX_METADATA + 1).read_to_end(&mut bytes).map_err(|_| "Could not read the GitHub release metadata.")?;
    release_asset(&bytes, arch)
}

fn copy_verified(mut reader: impl Read, mut writer: impl Write, asset: &VerifiedAsset,
    mut progress: impl FnMut(u64)) -> Result<(), String> {
    let mut digest = Sha256::new();
    let mut received = 0u64;
    let mut buffer = [0u8; 64 * 1024];
    loop {
        let count = reader.read(&mut buffer).map_err(|_| "Could not read the AppImage bytes.")?;
        if count == 0 { break; }
        received += count as u64;
        if received > asset.size || received > MAX_APPIMAGE { return Err("AppImage exceeded its declared size.".into()); }
        writer.write_all(&buffer[..count]).map_err(|_| "Could not write the AppImage. Check available disk space and folder permissions.")?;
        digest.update(&buffer[..count]);
        progress(received);
    }
    if received != asset.size { return Err("AppImage was incomplete or did not match its declared size.".into()); }
    if format!("{:x}", digest.finalize()) != asset.sha256 { return Err("AppImage SHA-256 did not match the published digest.".into()); }
    writer.flush().map_err(|_| "Could not flush the AppImage file.".to_owned())
}

fn plain_file(meta: &fs::Metadata) -> bool {
    if !meta.is_file() || meta.file_type().is_symlink() { return false; }
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        if meta.file_attributes() & 0x400 != 0 { return false; }
    }
    true
}

fn existing_verified(path: &Path, asset: &VerifiedAsset) -> Result<bool, String> {
    match fs::symlink_metadata(path) {
        Ok(meta) => {
            if !plain_file(&meta) || meta.len() != asset.size {
                return Err("A different file or link already exists with the release filename. Choose another folder; XDev does not overwrite files.".into());
            }
            let file = File::open(path).map_err(|_| "Could not read the existing AppImage.")?;
            if copy_verified(file, io::sink(), asset, |_| {}).is_err() {
                return Err("A file with the same release filename has a different checksum. Choose another folder; XDev does not overwrite files.".into());
            }
            Ok(true)
        }
        Err(err) if err.kind() == io::ErrorKind::NotFound => Ok(false),
        Err(_) => Err("Could not check the destination for an existing file.".into()),
    }
}

fn download_verified(app: &AppHandle, dir: &Path, dest: &Path, asset: &VerifiedAsset) -> Result<(), String> {
    let client = Client::builder().https_only(true).no_proxy().redirect(Policy::custom(|attempt| {
        if attempt.previous().len() >= 4 || !asset_redirect(attempt.url()) {
            attempt.error("Unexpected GitHub AppImage redirect")
        } else { attempt.follow() }
    })).connect_timeout(Duration::from_secs(10)).timeout(Duration::from_secs(600))
        .build().map_err(|_| "Could not initialize the AppImage download.")?;
    let response = client.get(&asset.url).header("User-Agent", "XDev-setup")
        .send().map_err(|_| "Could not download the verified AppImage. Check the connection and retry.")?;
    if response.status().as_u16() != 200 || response.content_length().is_some_and(|len| len != asset.size) {
        return Err("AppImage server response did not match the expected release file.".into());
    }
    // Temporary file is created only inside the chosen folder. Dropping it cleans up our own partial file.
    let mut file = tempfile::Builder::new().prefix(".xdev-xtool-").suffix(".part").tempfile_in(dir)
        .map_err(|_| "Could not create a temporary AppImage in this folder.")?;
    let _ = app.emit_to("main", "xdev-setup-progress", StageProgress { received: 0, total: asset.size });
    let mut last = Instant::now();
    copy_verified(response, file.as_file_mut(), asset, |received| {
        if last.elapsed() >= Duration::from_millis(250) || received == asset.size {
            let _ = app.emit_to("main", "xdev-setup-progress", StageProgress { received, total: asset.size });
            last = Instant::now();
        }
    })?;
    file.as_file().sync_all().map_err(|_| "Could not flush the verified AppImage to disk.")?;
    // No overwrite, including if another process created the destination during transfer.
    file.persist_noclobber(dest).map_err(|_| "Could not save the verified AppImage without replacing an existing file. Select another folder.")?;
    Ok(())
}

fn wsl_arch(project: Option<&Path>) -> Result<&'static str, String> {
    if !crate::xtool::wsl_probe() { return Err("WSL is not ready. Install or configure your Linux distribution first, then retry.".into()); }
    let mut command = Command::new("wsl.exe");
    if let Some(path) = project {
        let target = crate::xtool::wsl_target(path.to_str().ok_or("Unsupported project path.")?)?;
        if let Some(distro) = target.distribution { command.args(["--distribution", &distro]); }
    }
    command.args(["--exec", "uname", "-m"]).stdin(Stdio::null()).stderr(Stdio::null()).stdout(Stdio::piped());
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        command.creation_flags(0x08000000);
    }
    let ready_error = || "Could not verify the selected/default WSL distribution. Open that Linux terminal and retry.".to_owned();
    let mut child = command.spawn().map_err(|_| ready_error())?;
    let Some(stdout) = child.stdout.take() else { let _ = child.kill(); let _ = child.wait(); return Err(ready_error()); };
    let (sender, receiver) = mpsc::sync_channel(1);
    thread::spawn(move || {
        let mut bytes = Vec::new();
        let result = stdout.take(33).read_to_end(&mut bytes).ok().filter(|_| bytes.len() <= 32)
            .and_then(|_| std::str::from_utf8(&bytes).ok()).and_then(architecture);
        let _ = sender.send(result);
    });
    let started = Instant::now();
    loop {
        match child.try_wait() {
            Ok(Some(exit)) if exit.success() => return receiver.recv_timeout(Duration::from_secs(1)).ok().flatten()
                .ok_or_else(|| "Could not identify a supported x86_64 or aarch64 WSL architecture.".into()),
            Ok(Some(_)) => return Err(ready_error()),
            Err(_) => { let _ = child.kill(); let _ = child.wait(); return Err(ready_error()); }
            Ok(None) if started.elapsed() >= PROBE_TIMEOUT => { let _ = child.kill(); let _ = child.wait(); return Err(ready_error()); }
            Ok(None) => thread::sleep(Duration::from_millis(100)),
        }
    }
}

#[tauri::command]
pub(crate) async fn stage_xtool(app: AppHandle, state: State<'_, crate::SharedState>) -> Result<StageResult, String> {
    let guard = StageGuard::acquire()?;
    *PENDING.lock().map_err(crate::lock_error)?=None;
    let project = state.0.lock().map_err(crate::lock_error)?.launch_path.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let _guard = guard;
        let arch = if cfg!(windows) { wsl_arch(project.as_deref())? }
            else if cfg!(target_os = "linux") { architecture(std::env::consts::ARCH).ok_or("Unsupported Linux architecture.")? }
            else { return Err("AppImage staging supports Windows/WSL and Linux only.".into()); };
        // A working existing CLI always skips disk/network changes, even if a newer release exists.
        if crate::xtool::tool_probe(project.as_deref(), "xtool", &["--help"]) {
            return Ok(StageResult::without_file("skipped", "Existing xtool is working; nothing was downloaded or changed."));
        }
        if cfg!(windows) && arch != "x86_64" {
            return Err("Windows preview staging currently supports x86_64 WSL only. Use upstream download instructions for other architectures.".into());
        }
        let Some(selected) = app.dialog().file().blocking_pick_folder() else {
            return Ok(StageResult::without_file("cancelled", "Folder selection was cancelled. Nothing was downloaded."));
        };
        let chosen = selected.into_path().map_err(|_| "Choose a filesystem folder for the AppImage.")?;
        let dir = chosen.canonicalize().map_err(|_| "Could not open the chosen folder.")?;
        if !dir.is_dir() { return Err("Choose an existing folder for the AppImage.".into()); }
        // Restrict Windows paths to drive folders or native WSL UNC shares, not arbitrary remote URLs/shares.
        if cfg!(windows) {
            crate::xtool::wsl_target(dir.to_str().ok_or("Unsupported destination path.")?)?;
        }
        // The user may have finished external setup while the picker was open. Recheck before any network request.
        if cfg!(windows) && wsl_arch(project.as_deref())? != arch {
            return Err("The WSL architecture changed during folder selection. Retry the setup check.".into());
        }
        if crate::xtool::tool_probe(project.as_deref(), "xtool", &["--help"]) {
            return Ok(StageResult::without_file("skipped", "Existing xtool is working; nothing was downloaded or changed."));
        }
        let distro=if cfg!(windows){Some(selected_distro(project.as_deref())?)}else{None};
        if let Some(ref d)=distro{
            let raw=wsl_capture(Some(d),&["uname","-m"],PROBE_TIMEOUT,32).ok_or("Could not verify the selected WSL architecture.")?;
            if architecture(&raw)!=Some(arch){return Err("The selected distribution architecture changed. Rescan and retry.".into());}
        }
        let asset = release_metadata(arch)?;
        let destination = dir.join(&asset.filename);
        let display = chosen.join(&asset.filename);
        if existing_verified(&destination, &asset)? {
            remember_install(&display,distro.as_deref(),&asset)?;
            return Ok(StageResult::file("already_staged", "Already downloaded and verified. Activate the existing file or keep it for manual installation.", &display, &asset));
        }
        // Reconfirm the CLI before starting the potentially large transfer.
        if crate::xtool::tool_probe(project.as_deref(), "xtool", &["--help"]) {
            return Ok(StageResult::without_file("skipped", "Existing xtool is working; no AppImage download was needed."));
        }
        download_verified(&app, &dir, &destination, &asset)?;
        remember_install(&display,distro.as_deref(),&asset)?;
        Ok(StageResult::file("staged", "Downloaded and SHA-256 checked. Activate it in WSL using the separate install button.", &display, &asset))
    }).await.map_err(|_| "AppImage staging did not complete.".to_owned())?
}

// Allow only fixed official destinations. No arbitrary URL or browser credentials.
#[tauri::command]
pub(crate) fn open_setup_page(app:AppHandle,page:String)->Result<(),String>{
    use tauri_plugin_opener::OpenerExt;
    let url=match page.as_str(){
        "xcode"=>"https://developer.apple.com/download/all/?q=Xcode",
        "xtool"=>"https://xtool.sh/documentation/xtool/installation-linux/",
        "swift"=>"https://swift.org/install/linux/",
        "wsl"=>"https://learn.microsoft.com/windows/wsl/install",
        _=>return Err("Unknown setup guide.".into())
    };
    app.opener().open_url(url,None::<&str>).map_err(|_|"Could not open the official guide in your browser.".into())
}
#[tauri::command]
pub(crate) async fn choose_xcode_archive(app:AppHandle,state:State<'_,crate::SharedState>)->Result<Option<String>,String>{
    if !cfg!(windows){return Err("This archive path helper requires Windows with WSL.".into());}
    let project=state.0.lock().map_err(crate::lock_error)?.launch_path.clone();
    tauri::async_runtime::spawn_blocking(move||{
        let distro=selected_distro(project.as_deref())?;
        let Some(file)=app.dialog().file().add_filter("Xcode archive",&["xip"]).blocking_pick_file() else{return Ok(None);};
        let path=file.into_path().map_err(|_|"Select a local Xcode archive.")?;
        if !path.extension().and_then(|e|e.to_str()).is_some_and(|e|e.eq_ignore_ascii_case("xip"))||!path.is_file(){return Err("Select the downloaded Xcode .xip file.".into());}
        let target=crate::xtool::wsl_target(path.to_str().ok_or("Unsupported archive path.")?)?;
        let converted=if let Some(source)=target.distribution{
            if !source.eq_ignore_ascii_case(&distro){return Err("The archive is in another WSL distribution. Move it to a Windows drive folder or select the correct distribution.".into());}
            target.directory
        }else{
            wsl_capture(Some(&distro),&["wslpath","-a","-u",&target.directory],PROBE_TIMEOUT,8192).ok_or("Could not translate the archive path.")?.trim().to_owned()
        };
        if !converted.starts_with('/')||converted.chars().any(|c|c.is_control()){return Err("Unsupported archive path.".into());}
        Ok(Some(converted))
    }).await.map_err(|_|"Archive selection did not complete.".to_owned())?
}
// Signing credentials belong to xtool and Apple, never the WebView or its PTY.
// A separately created console has no pipes/listeners back into XDev.
#[tauri::command]
pub(crate) async fn open_xtool_setup(state:State<'_,crate::SharedState>,confirmed:bool)->Result<crate::Outcome,String>{
    if !confirmed||!cfg!(windows){return Err("Confirm opening the separate xtool setup console.".into());}
    let project={let session=state.0.lock().map_err(crate::lock_error)?;if session.job.is_some(){return Err("Finish the active build before configuring signing.".into());}session.launch_path.clone()};
    tauri::async_runtime::spawn_blocking(move||{
        let distro=selected_distro(project.as_deref())?;
        let program=crate::xtool::resolve_xtool(Some(&distro));
        if wsl_capture(Some(&distro),&[&program,"--help"],PROBE_TIMEOUT,65536).is_none(){return Err("xtool is not available in the active WSL distribution. Activate it and rescan first.".into());}
        let mut cmd=Command::new("wsl.exe");
        cmd.args(["--distribution",&distro,"--exec",&program,"setup"]);
        #[cfg(windows)] { use std::os::windows::process::CommandExt; cmd.creation_flags(0x00000010); }
        if SETUP_CONSOLE.compare_exchange(false,true,Ordering::AcqRel,Ordering::Acquire).is_err(){return Err("xtool setup is already open. Complete or close that console first.".into());}
        match cmd.spawn(){
            Ok(mut child)=>{thread::spawn(move||{let _=child.wait();SETUP_CONSOLE.store(false,Ordering::Release);});},
            Err(_)=>{SETUP_CONSOLE.store(false,Ordering::Release);return Err("Could not open the separate xtool setup console.".into());}
        }
        Ok(crate::outcome(true,"Opened xtool setup in a separate console. Complete the prompts there, then rescan."))
    }).await.map_err(|_|"Setup console could not be opened.".to_owned())?
}
#[cfg(test)]
mod tests {
    use super::*;

    const TAG: &str = "1.26.0";
    fn fixture() -> serde_json::Value { serde_json::json!({
        "tag_name": TAG, "draft": false, "prerelease": false,
        "assets": [{ "name":"xtool-x86_64.AppImage", "size":3,
            "browser_download_url":"https://github.com/xtool-org/xtool/releases/download/1.26.0/xtool-x86_64.AppImage",
            "digest": "sha256:ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad" }]
    }) }
    fn parse(value: &serde_json::Value) -> Result<VerifiedAsset, String> {
        release_asset(value.to_string().as_bytes(), "x86_64")
    }
    #[test]
    fn requires_stable_expected_url_and_sha256() {
        let asset = parse(&fixture()).unwrap();
        assert_eq!(asset.filename, "xtool-1.26.0-x86_64.AppImage");
        assert_eq!(asset.size, 3);
        assert!(release_asset(fixture().to_string().as_bytes(), "aarch64").is_err());
        assert!(release_asset(fixture().to_string().as_bytes(), "../bad").is_err());
        for (field, invalid) in [("draft", serde_json::json!(true)), ("prerelease", serde_json::json!(true)),
            ("tag_name", serde_json::json!("../evil")), ("tag_name", serde_json::json!("1.26.0-beta.1"))] {
            let mut value = fixture(); value[field] = invalid; assert!(parse(&value).is_err());
        }
        for (field, invalid) in [("browser_download_url", serde_json::json!("https://example.com/xtool-x86_64.AppImage")),
            ("digest", serde_json::json!(null)), ("digest", serde_json::json!("sha256:0")),
            ("size", serde_json::json!(0)), ("size", serde_json::json!(MAX_APPIMAGE + 1))] {
            let mut value = fixture(); value["assets"][0][field] = invalid; assert!(parse(&value).is_err());
        }
        let mut duplicate = fixture(); let other = duplicate["assets"][0].clone();
        duplicate["assets"].as_array_mut().unwrap().push(other);
        assert!(parse(&duplicate).is_err());
        assert!(release_asset(&vec![0; MAX_METADATA as usize + 1], "x86_64").is_err());
    }
    #[test]
    fn verifies_streamed_payload_and_does_not_read_oversized_input() {
        let asset = parse(&fixture()).unwrap();
        let mut output = Vec::new();
        copy_verified(&b"abc"[..], &mut output, &asset, |_| {}).unwrap();
        assert_eq!(output, b"abc");
        for bytes in [&b"ab"[..], &b"abd"[..], &b"abcd"[..]] {
            assert!(copy_verified(bytes, io::sink(), &asset, |_| {}).is_err());
        }
    }
    #[test]
    fn allows_only_https_exact_release_asset_redirect_hosts() {
        for url in ["https://release-assets.githubusercontent.com/path", "https://objects.githubusercontent.com/path", "https://github-releases.githubusercontent.com/path"] {
            assert!(asset_redirect(&Url::parse(url).unwrap()));
        }
        for url in ["http://release-assets.githubusercontent.com/path", "https://release-assets.githubusercontent.com.example.com/path",
            "https://github.com/another/repo", "https://release-assets.githubusercontent.com:8443/path", "https://name@objects.githubusercontent.com/path"] {
            assert!(!asset_redirect(&Url::parse(url).unwrap()));
        }
    }
    #[test]
    fn preserves_existing_files_and_reuses_only_verified_matches() {
        let sandbox = tempfile::tempdir().unwrap();
        let asset = parse(&fixture()).unwrap();
        let destination = sandbox.path().join(&asset.filename);
        assert!(!existing_verified(&destination, &asset).unwrap());
        fs::write(&destination, b"bad").unwrap();
        assert!(existing_verified(&destination, &asset).is_err());
        assert_eq!(fs::read(&destination).unwrap(), b"bad");
        fs::write(&destination, b"abc").unwrap();
        assert!(existing_verified(&destination, &asset).unwrap());
        let partial = tempfile::NamedTempFile::new_in(sandbox.path()).unwrap();
        assert!(partial.persist_noclobber(&destination).is_err());
        assert_eq!(fs::read(&destination).unwrap(), b"abc");
    }
}
