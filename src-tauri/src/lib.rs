mod workspace;
mod xtool;
mod upstream;
mod setup_download;
mod formatter;
mod project_create;
mod syntax_check;
mod language_server;
mod scratch_run;
mod project_search;
mod device_lab;
mod swift_tools;
mod marketplace;
mod wireless;
mod device_preview;
mod windows_tools;
mod user_terminal;
mod recent_projects;
mod source_control;
mod deployment_diagnostics;
mod registration;

use serde::Serialize;
use std::{path::PathBuf, process::{Child, Command}, sync::{Arc, Mutex, mpsc}, thread, time::{Duration, Instant}};
use tauri::{AppHandle, Emitter, Manager, State, WindowEvent};
use tauri_plugin_dialog::DialogExt;

#[derive(Clone, Default)]
struct SharedState(Arc<Mutex<Session>>);
#[derive(Default)]
struct Session {
    root: Option<PathBuf>,
    launch_path: Option<PathBuf>,
    job: Option<Job>,
    preflight: Option<Preflight>,
    capturing: bool,
    git_active: bool,
    registration_active: bool,
    dirty: bool,
    allow_exit: bool,
}
struct Preflight{started:Instant,cancelled:bool}
impl Session{fn active(&self)->bool{self.job.is_some()||self.preflight.is_some()||self.capturing||self.git_active||self.registration_active}}
enum JobStage {
    Build, Package, UsbRun,
    WifiBuild(wireless::Target),
    WifiInstall { target: wireless::Target, bundle_id: Option<String> },
    WifiLaunch,
}
impl JobStage {
    fn label(&self)->&'static str{match self{
        Self::Build=>"Building",Self::Package=>"Signing and packaging",Self::UsbRun=>"USB build and deployment",
        Self::WifiBuild(_)=>"Wireless build and signing",Self::WifiInstall{..}=>"Wireless installation",Self::WifiLaunch=>"Launching application"
    }}
    fn timeout_message(&self)->&'static str{match self{
        Self::Build=>"Build timed out. Check Swift dependencies and toolchain; no installation was requested. WSL children may need separate cleanup.",
        Self::Package|Self::WifiBuild(_)=>"Signing or packaging timed out. Check existing xtool setup and network access. No installation was attempted; WSL children may need separate cleanup.",
        Self::UsbRun=>"USB Run timed out. Check device listing, pairing and USB ownership in Settings. Installation is unverified; WSL children may need separate cleanup.",
        Self::WifiInstall{..}=>"Wireless installation timed out. The IPA remains in the project; check the phone before attempting another install.",
        Self::WifiLaunch=>"Automatic launch timed out after installation. Open the installed app on the iPhone."
    }}
}
#[derive(Serialize)]
#[serde(rename_all="camelCase")]
struct DeploymentProgress {stage:&'static str,elapsed_secs:u64,timeout_secs:u64,cancelling:bool}
struct Job {
    child: Child,
    cancelled: bool,
    stage: JobStage,
    output: mpsc::Receiver<String>,
    started: Instant,
    last_log: Option<String>,
    artifact: Option<String>,
    install_confirmed: bool,
    observed_phase: deployment_diagnostics::Phase,
    observed_failure: Option<deployment_diagnostics::Failure>,
}
impl Job {
    fn start(command: Command, stage: JobStage) -> std::io::Result<Self> {
        let (child, output) = wireless::spawn_logged(command)?;
        Ok(Self { child, cancelled: false, stage, output, started: Instant::now(),
            last_log: None, artifact: None, install_confirmed: false, observed_phase: Default::default(), observed_failure: None })
    }
    fn timeout(&self) -> Duration {
        Duration::from_secs(match &self.stage {
            JobStage::Build | JobStage::Package | JobStage::UsbRun | JobStage::WifiBuild(_) => 600,
            JobStage::WifiInstall { .. } => 180, JobStage::WifiLaunch => 45,
        })
    }
}

#[derive(Serialize)]
struct Project { root: String, files: Vec<String>, folders:Vec<String>, #[serde(rename="historyId")] history_id:Option<String> }
#[derive(Serialize)]
struct Outcome { ok: bool, message: String }
#[derive(Serialize)]
struct Check { name: String, ok: bool, detail: String }
fn outcome(ok: bool, message: impl Into<String>) -> Outcome { Outcome { ok, message: message.into() } }
fn emit_status(app: &AppHandle, value: &str) { let _ = app.emit_to("main", "xdev-status", value); }
fn emit_log(app: &AppHandle, value: &str) { let _ = app.emit_to("main", "xdev-log", value); }
fn lock_error<T>(_: std::sync::PoisonError<T>) -> String { "XDev session unavailable; restart the application.".into() }

#[tauri::command]
async fn choose_project(app: AppHandle, state: State<'_, SharedState>, lsp:State<'_,language_server::LspState>) -> Result<Option<Project>, String> {
    if state.0.lock().map_err(lock_error)?.active() {
        return Err("Cancel or finish the active command before changing projects.".into());
    }
    let picker=app.clone();
    let selected = tauri::async_runtime::spawn_blocking(move || picker.dialog().file().blocking_pick_folder())
        .await.map_err(|_| "Folder dialog could not be opened.")?;
    let Some(selected) = selected else { return Ok(None); };
    let path = selected.into_path().map_err(|_| "Select a local filesystem folder.")?;
    let root = workspace::canonical_root(&path)?;
    let (files,folders)=workspace::list_tree(&root);
    let display = path.to_string_lossy().to_string();
    let mut session = state.0.lock().map_err(lock_error)?;
    if session.active() { return Err("Command started while choosing a folder; please try again after it completes.".into()); }
    language_server::stop_all(&lsp);
    let history_id=recent_projects::record(&app,&path,&root).ok();
    session.root = Some(root);
    session.launch_path = Some(path);
    Ok(Some(Project { root: display, files, folders, history_id }))
}

#[tauri::command]
async fn create_project(app:AppHandle,state:State<'_,SharedState>,lsp:State<'_,language_server::LspState>,name:String)->Result<Option<Project>,String>{
    if !project_create::valid_name(&name){return Err("Use a valid project name.".into());}
    if state.0.lock().map_err(lock_error)?.active(){return Err("Finish the active command first.".into());}
    let picker=app.clone();
    let selected=tauri::async_runtime::spawn_blocking(move||picker.dialog().file().blocking_pick_folder()).await.map_err(|_|"Folder dialog failed.")?;
    let Some(selected)=selected else{return Ok(None);};
    let parent=selected.into_path().map_err(|_|"Choose a local folder.")?;
    let mut session=state.0.lock().map_err(lock_error)?;
    if session.active(){return Err("Finish the active command first.".into());}
    let path=project_create::create(&parent,&name)?;
    // Preserve the user's original path representation for WSL translation.
    let launch=parent.join(&name);
    let root=workspace::canonical_root(&path)?;
    let files=workspace::list_files(&root);
    let folders=workspace::list_folders(&root);
    language_server::stop_all(&lsp);
    let history_id=recent_projects::record(&app,&launch,&root).ok();
    session.root=Some(root);session.launch_path=Some(launch.clone());
    Ok(Some(Project{root:launch.to_string_lossy().to_string(),files,folders,history_id}))
}
#[tauri::command]
async fn open_recent(app:AppHandle,state:State<'_,SharedState>,id:String)->Result<Project,String>{
    let shared=state.inner().clone();
    tauri::async_runtime::spawn_blocking(move||{
        let (path,root)=recent_projects::lookup(&app,&id)?;
        let (files,folders)=workspace::list_tree(&root);
        let mut session=shared.0.lock().map_err(lock_error)?;
        if session.active(){return Err("Finish the active command before changing projects.".into());}
        if workspace::canonical_root(&path)?!=root{return Err("Recent project changed. Select the folder again.".into());}
        language_server::stop_all(&app.state::<language_server::LspState>());
        let history_id=recent_projects::record(&app,&path,&root).ok();
        session.root=Some(root);session.launch_path=Some(path.clone());
        Ok(Project{root:path.to_string_lossy().into(),files,folders,history_id})
    }).await.map_err(|_|"Could not reopen the recent project.".to_owned())?
}
#[tauri::command]
fn close_project(app:AppHandle,state:State<'_,SharedState>,lsp:State<'_,language_server::LspState>,forget_last:bool)->Result<(),String>{
    let mut session=state.0.lock().map_err(lock_error)?;
    if session.active(){return Err("Finish the active command before closing the project.".into());}
    language_server::stop_all(&lsp);session.root=None;session.launch_path=None;
    if forget_last{let _=recent_projects::clear_last(&app);}
    Ok(())
}
#[tauri::command]
fn set_workspace_dirty(state:State<'_,SharedState>,dirty:bool)->Result<(),String>{
    state.0.lock().map_err(lock_error)?.dirty=dirty;Ok(())
}
#[tauri::command]
fn confirm_exit(app:AppHandle,state:State<'_,SharedState>)->Result<(),String>{
    state.0.lock().map_err(lock_error)?.allow_exit=true;
    let result=app.get_webview_window("main").ok_or("Main window unavailable.")?.close();
    if result.is_err(){state.0.lock().map_err(lock_error)?.allow_exit=false;}
    result.map_err(|_|"Could not close the window.".into())
}
#[tauri::command]
fn create_file(state:State<'_,SharedState>,path:String)->Result<Vec<String>,String>{
    let session=state.0.lock().map_err(lock_error)?;
    if session.active(){return Err("Finish the active command first.".into());}
    let root=session.root.as_deref().ok_or("Open a project first.")?;
    let launch=session.launch_path.as_deref().ok_or("Open a project again.")?;
    if workspace::canonical_root(launch)?!=root{return Err("Project directory changed.".into());}
    workspace::create_text(root,&path)?;
    Ok(workspace::list_files(root))
}

#[tauri::command]
fn refresh_folders(state:State<'_,SharedState>)->Result<Vec<String>,String>{
    let session=state.0.lock().map_err(lock_error)?;
    let root=session.root.as_deref().ok_or("Open a project first.")?;
    if workspace::canonical_root(session.launch_path.as_deref().ok_or("Open a project again.")?)?!=root{return Err("Project directory changed.".into());}
    Ok(workspace::list_folders(root))
}
#[tauri::command]
fn create_folder(state:State<'_,SharedState>,path:String)->Result<Vec<String>,String>{
    let session=state.0.lock().map_err(lock_error)?;
    if session.active(){return Err("Finish the active command first.".into());}
    let root=session.root.as_deref().ok_or("Open a project first.")?;
    if workspace::canonical_root(session.launch_path.as_deref().ok_or("Open a project again.")?)?!=root{return Err("Project directory changed.".into());}
    workspace::create_folder(root,&path)?;
    Ok(workspace::list_folders(root))
}
#[tauri::command]
fn delete_file(state:State<'_,SharedState>,path:String,expected:String)->Result<Vec<String>,String>{
    let session=state.0.lock().map_err(lock_error)?;
    if session.active(){return Err("Finish the active command first.".into());}
    let root=session.root.as_deref().ok_or("Open a project first.")?;
    if workspace::canonical_root(session.launch_path.as_deref().ok_or("Open a project again.")?)?!=root{return Err("Project directory changed.".into());}
    workspace::delete_text(root,&path,&expected)?;
    Ok(workspace::list_files(root))
}
#[tauri::command]
fn refresh_files(state: State<'_, SharedState>) -> Result<Vec<String>, String> {
    let session = state.0.lock().map_err(lock_error)?;
    let root = session.root.as_deref().ok_or("Open a project folder first.")?;
    let path = session.launch_path.as_deref().ok_or("Choose the project again.")?;
    if workspace::canonical_root(path)? != root {
        return Err("Project folder changed. Open it again before refreshing.".into());
    }
    Ok(workspace::list_files(root))
}

#[tauri::command]
fn read_file(state: State<'_, SharedState>, path: String) -> Result<String, String> {
    let session = state.0.lock().map_err(lock_error)?;
    let root=session.root.as_deref().ok_or("Open a project folder first.")?;
    let launch=session.launch_path.as_deref().ok_or("Open the project again.")?;
    if workspace::canonical_root(launch)?!=root{return Err("Project directory changed. Open it again before reading.".into());}
    workspace::read_text(root,&path)
}

#[tauri::command]
fn save_file(state: State<'_, SharedState>, path: String, content: String, expected: String) -> Result<(), String> {
    let session = state.0.lock().map_err(lock_error)?;
    let root = session.root.as_deref().ok_or("Open a project folder first.")?;
    let launch = session.launch_path.as_deref().ok_or("Choose the project again.")?;
    if workspace::canonical_root(launch)? != root { return Err("Project directory changed. Open it again before saving.".into()); }
    workspace::save_text(root, &path, &content, &expected)
}

// Allowlist stable progress/status phrases and broad diagnostic categories.
// No arbitrary raw output, source text, paths, Apple IDs or auth data enters
// the log event stream. Unknown diagnostics are intentionally summarized.
fn safe_progress(line: &str) -> Option<String> {
    let line = line.trim();
    if line == "Planning..." { return Some("Planning build…".into()); }
    if line == "Building for debugging..." || line == "Building for production..." { return Some("Swift compilation started.".into()); }
    if line.starts_with("Build complete!") { return Some("Swift compilation completed.".into()); }
    if line.starts_with("Packaging...") { return Some("Packaging application…".into()); }
    for phase in ["Provisioning", "Signing"] {
        let prefix = format!("[{phase}] ");
        if let Some(percent) = line.strip_prefix(&prefix).and_then(|v| v.strip_suffix('%'))
            .and_then(|v| v.parse::<u8>().ok()).filter(|v| *v <= 100) {
            return Some(format!("{phase}: {percent}%"));
        }
    }
    // InstallationProxy log timestamps and host names are discarded.
    for stage in ["CreatingStagingDirectory", "ExtractingPackage", "InspectingPackage", "PreflightingApplication",
        "VerifyingApplication", "CreatingContainer", "InstallingApplication", "PostflightingApplication",
        "SandboxingApplication", "GeneratingApplicationMap", "InstallComplete"] {
        if line.ends_with(&format!("Stage: {stage}")) { return Some(format!("Installation: {stage}")); }
    }
    if line.ends_with("Upload complete.") { return Some("Wireless upload complete.".into()); }
    if line.ends_with("Installation succeed.") { return Some("Installation reported successful.".into()); }
    if line.contains("LockdownClient.Error.muxError") || line.contains("opTimeout") {
        return Some("Device service timed out or disconnected. Check the selected connection in Settings.".into());
    }
    if line.to_ascii_lowercase().starts_with("error:") {
        return Some(deployment_diagnostics::classify(line).unwrap_or(deployment_diagnostics::Failure::Other).message().into());
    }
    if line.contains("error:") {
        let message = if line.contains("cannot find") && line.contains("in scope") { "Compiler error: name or type not found in scope." }
            else if line.contains("cannot convert") { "Compiler error: incompatible types." }
            else if line.contains("no such module") { "Compiler error: module unavailable." }
            else if line.contains("expected") { "Compiler error: expected syntax is missing." }
            else { "An error was reported; private command detail withheld." };
        return Some(message.into());
    }
    if line.contains("warning:") { return Some("A build warning was reported; private detail withheld.".into()); }
    None
}

fn observe_output(app: &AppHandle, job: &mut Job, line: &str) {
    job.observed_phase.observe(line);
    job.observed_failure = deployment_diagnostics::remember(job.observed_failure, deployment_diagnostics::classify(line));
    if matches!(&job.stage, JobStage::Package|JobStage::WifiBuild(_)) {
        if let Some(name) = wireless::artifact_name(line) { job.artifact = Some(name); }
    }
    if matches!(&job.stage, JobStage::WifiInstall { .. }) &&
        (line.trim().ends_with("Stage: InstallComplete") || line.trim().ends_with("Installation succeed.")) {
        job.install_confirmed = true;
    }
    if let Some(value) = safe_progress(line) {
        if job.last_log.as_ref() != Some(&value) {
            emit_log(app, &value);
            job.last_log = Some(value);
        }
    }
}
fn drain_output(app: &AppHandle, job: &mut Job, exited: bool) {
    for _ in 0..256 {
        let next = if exited { job.output.recv_timeout(Duration::from_millis(8)).ok() } else { job.output.try_recv().ok() };
        match next { Some(line) => observe_output(app, job, &line), None => break }
    }
}
fn command_failed(app: &AppHandle, message: &str) {
    emit_status(app, "failed"); emit_log(app, message);
}

fn deployment_monitor(app: AppHandle, shared: SharedState) {
    thread::spawn(move || loop {
        let Ok(mut session) = shared.0.lock() else { return; };
        let Some(job) = session.job.as_mut() else { return; };
        drain_output(&app, job, false);
        match job.child.try_wait() {
            Ok(None) => {
                if job.started.elapsed() > job.timeout() {
                    let message=job.stage.timeout_message();
                    let _ = job.child.kill(); let _ = job.child.wait();
                    session.job = None;
                    command_failed(&app,message);
                    return;
                }
                drop(session); thread::sleep(Duration::from_millis(100));
            }
            Ok(Some(exit)) => {
                let Some(mut job) = session.job.take() else { return; };
                drain_output(&app, &mut job, true);
                if job.cancelled {
                    emit_status(&app, "cancelled");
                    emit_log(&app, "Local command ended. XDev did not verify that the iPhone app or any WSL child processes stopped.");
                    return;
                }
                if !exit.success() {
                    let message = if matches!(&job.stage, JobStage::WifiLaunch) {
                        "Application installed, but automatic launch failed. Open the installed app on the iPhone."
                    } else if matches!(&job.stage, JobStage::WifiInstall{..}) {
                        "Signed IPA remains in the project xtool directory, but wireless installation failed. Reconnect in Settings and retry; XDev does not automatically retry an installation."
                    } else if matches!(&job.stage, JobStage::Package|JobStage::WifiBuild(_)) {
                        "Signed IPA command failed before installation. Review the safe error category above; existing wireless pairing was not changed."
                    } else { "Development command failed. Review the safe diagnostic summary. Private raw output is withheld." };
                    if matches!(&job.stage, JobStage::Package|JobStage::WifiBuild(_)|JobStage::Build) {
                        let status = exit.code().map(|code| format!("exit code {code}")).unwrap_or_else(|| "no exit code".into());
                        emit_log(&app, &format!("Development command stopped {} ({status}).", job.observed_phase.description()));
                        if let Some(failure) = job.observed_failure { emit_log(&app, failure.message()); }
                        else { emit_log(&app, "No recognized error category was observed. Try Build-only, then Package signed IPA, to isolate compilation from signing."); }
                        emit_log(&app, "No iPhone installation was attempted by this command.");
                    }
                    command_failed(&app, message);
                    return;
                }
                match job.stage {
                    JobStage::Build => {
                        emit_status(&app, "completed");
                        emit_log(&app, "Build-only command completed successfully; no phone deployment requested.");
                    }
                    JobStage::Package => {
                        match session.root.as_deref().and_then(|root|job.artifact.as_deref().and_then(|name|wireless::artifact_path(root,name))) {
                            Some(_) if session.launch_path.as_deref().and_then(|p|workspace::canonical_root(p).ok()).as_ref()==session.root.as_ref()=>{
                                emit_status(&app,"completed");emit_log(&app,"Signed IPA packaged in the project's xtool directory. No iPhone installation was attempted.");
                            }
                            _=>command_failed(&app,"Packaging exited successfully but the signed IPA could not be verified in the selected project.")
                        }
                    }
                    JobStage::UsbRun => {
                        emit_status(&app, "completed");
                        emit_log(&app, "xtool dev exited successfully. Confirm the application opened on the iPhone.");
                    }
                    JobStage::WifiBuild(target) => {
                        let artifact = session.root.as_deref().and_then(|root| job.artifact.as_deref()
                            .and_then(|name| wireless::artifact_path(root, name)));
                        let Some(artifact) = artifact else {
                            command_failed(&app, "Build succeeded, but the reported signed IPA could not be verified in the project xtool directory. Nothing was installed.");
                            return;
                        };
                        // Ensure the selected folder is still the same project before deployment.
                        if session.launch_path.as_deref().and_then(|p| workspace::canonical_root(p).ok()).as_ref() != session.root.as_ref() {
                            command_failed(&app, "Project location changed during the build. Open it again before deploying.");
                            return;
                        }
                        if wireless::connected_target(&app.state::<wireless::WirelessState>()).ok().as_ref()!=Some(&target){
                            command_failed(&app,"Signed IPA was packaged, but the wireless connection changed during the build. Reconnect in Settings, then retry. No installation was attempted.");
                            return;
                        }
                        let bundle_id = wireless::bundle_id(&artifact);
                        let command = match target.install(&artifact) {
                            Ok(command) => command,
                            Err(_) => { command_failed(&app, "Signed IPA created, but the associated native Python device tools are unavailable. Check Setup."); return; }
                        };
                        match Job::start(command, JobStage::WifiInstall { target, bundle_id }) {
                            Ok(next) => {
                                emit_log(&app, "Signed IPA packaged. Installing through the selected Windows wireless connection…");
                                session.job = Some(next);
                                drop(session);
                                continue;
                            }
                            Err(_) => {
                                command_failed(&app, "Signed IPA created, but wireless installer could not start. Check native pymobiledevice3.");
                                return;
                            }
                        }
                    }
                    JobStage::WifiInstall { target, bundle_id } => {
                        if !job.install_confirmed {
                            emit_status(&app, "completed");
                            emit_log(&app, "Installer exited successfully. InstallComplete was not observed; verify the app on your iPhone.");
                            return;
                        }
                        emit_log(&app, "Wireless installation completed successfully.");
                        if let Some(id) = bundle_id {
                            let command = match target.launch(&id) {
                                Ok(command) => command,
                                Err(_) => { command_failed(&app, "Application installed, but native launcher unavailable. Open the app manually."); return; }
                            };
                            match Job::start(command, JobStage::WifiLaunch) {
                                Ok(next) => {
                                    emit_log(&app, "Launching the installed application…");
                                    session.job = Some(next);
                                    drop(session);
                                    continue;
                                }
                                Err(_) => { command_failed(&app, "Application installed, but launch command could not start. Open the app manually."); }
                            }
                        } else {
                            emit_status(&app, "completed");
                            emit_log(&app, "Installed successfully. Open the app on iPhone; the signed bundle's launch identifier could not be verified.");
                        }
                    }
                    JobStage::WifiLaunch => {
                        emit_status(&app, "completed");
                        emit_log(&app, "Wireless install and launch commands succeeded. Confirm the app opens on the iPhone.");
                    }
                }
                return;
            }
            Err(_) => {
                let _ = job.child.kill(); let _ = job.child.wait();
                session.job = None;
                command_failed(&app, "XDev could not monitor the local command.");
                return;
            }
        }
    });
}

#[tauri::command]
fn run(app: AppHandle, state: State<'_, SharedState>, wireless: State<'_, wireless::WirelessState>) -> Result<Outcome, String> { start_project(app,state,JobStage::UsbRun,&wireless) }
#[tauri::command]
fn build_project(app:AppHandle,state:State<'_,SharedState>,wireless:State<'_,wireless::WirelessState>)->Result<Outcome,String>{start_project(app,state,JobStage::Build,&wireless)}
#[tauri::command]
fn build_signed_ipa(app:AppHandle,state:State<'_,SharedState>,wireless:State<'_,wireless::WirelessState>)->Result<Outcome,String>{start_project(app,state,JobStage::Package,&wireless)}
#[tauri::command]
async fn run_wireless(app: AppHandle, state: State<'_, SharedState>, wireless: State<'_, wireless::WirelessState>) -> Result<Outcome,String> {
    let (selected,target)={
        let mut session=state.0.lock().map_err(lock_error)?;
        if session.active(){return Ok(outcome(false,"A run command is already active."));}
        let selected=session.root.clone().ok_or("Open a project folder first.")?;
        let target=wireless::connected_target(&wireless)?;
        session.preflight=Some(Preflight{started:Instant::now(),cancelled:false});
        (selected,target)
    };
    let check=target.clone();
    let verified=tauri::async_runtime::spawn_blocking(move||wireless::probe_target(&check)).await.unwrap_or(false);
    if !verified{
        let mut session=state.0.lock().map_err(lock_error)?;
        let cancelled=session.preflight.take().is_some_and(|p|p.cancelled);
        if cancelled{return Ok(outcome(false,"Wireless verification cancelled. No build was started."));}
        wireless::invalidate_target(&wireless,&target);
        return Ok(outcome(false,"Developer services did not respond. Reconnect and retry; no build or installation was started."));
    }
    start_project_checked(app,state,JobStage::WifiBuild(target),&wireless,Some(selected))
}
fn start_project(app:AppHandle,state:State<'_,SharedState>,stage:JobStage,wifi:&wireless::WirelessState)->Result<Outcome,String>{
    start_project_checked(app,state,stage,wifi,None)
}
fn start_project_checked(app:AppHandle,state:State<'_,SharedState>,stage:JobStage,wifi:&wireless::WirelessState,expected_root:Option<PathBuf>)->Result<Outcome,String>{
    let mut session = state.0.lock().map_err(lock_error)?;
    if expected_root.is_some(){
        if session.preflight.take().map_or(true,|p|p.cancelled){return Ok(outcome(false,"Wireless verification cancelled. No build was started."));}
        if session.root!=expected_root{return Ok(outcome(false,"Project changed during connection verification. Run again."));}
    }
    if session.active() { return Ok(outcome(false, "A run command is already active.")); }
    let Some(root) = session.root.as_deref() else { return Ok(outcome(false, "Open a project folder first.")); };
    let Some(path) = session.launch_path.as_deref() else { return Ok(outcome(false, "Choose the project again.")); };
    if workspace::canonical_root(path)? != root {
        return Ok(outcome(false, "Project folder changed. Open it again before running."));
    }
    if workspace::confined_file(root, "Package.swift").is_err() || workspace::confined_file(root, "xtool.yml").is_err() {
        return Ok(outcome(false, "Choose an xtool project containing Package.swift and xtool.yml at its root."));
    }
    if let JobStage::WifiBuild(ref target) = stage {
        if wireless::connected_target(wifi).ok().as_ref() != Some(target) {
            return Err("Wireless connection changed. Connect again before Run.".into());
        }
    } else { wireless::ready_for_other_run(wifi)?; }
    let (command, message) = match &stage {
        JobStage::Build => (xtool::project_command(path,true)?, "Started build-only command. No iPhone deployment requested."),
        JobStage::Package => (xtool::signed_ipa_command(path)?, "Started signed IPA packaging. No iPhone connection or deployment requested."),
        JobStage::UsbRun => (xtool::deployment_command(path)?, "Started USB Run. Connect and trust the iPhone."),
        JobStage::WifiBuild(_) => (xtool::signed_ipa_command(path)?, "Started wireless Run: build, provision, sign and package IPA."),
        _ => return Err("Invalid development stage.".into()),
    };
    if let Ok(job) = Job::start(command, stage) {
        session.job = Some(job);
        emit_status(&app, "running");
        emit_log(&app, message);
        let shared = state.inner().clone();
        drop(session);
        deployment_monitor(app, shared);
        Ok(outcome(true, "Development command started."))
    } else {
        command_failed(&app, "Could not start xtool. Verify WSL and xtool in Setup.");
        Ok(outcome(false, "Could not start xtool."))
    }
}
#[tauri::command]
fn deployment_progress(state:State<'_,SharedState>)->Result<Option<DeploymentProgress>,String>{
    let session=state.0.lock().map_err(lock_error)?;
    if let Some(p)=session.preflight.as_ref(){return Ok(Some(DeploymentProgress{stage:"Verifying wireless services",elapsed_secs:p.started.elapsed().as_secs(),timeout_secs:35,cancelling:p.cancelled}));}
    Ok(session.job.as_ref().map(|job|DeploymentProgress{stage:job.stage.label(),elapsed_secs:job.started.elapsed().as_secs(),timeout_secs:job.timeout().as_secs(),cancelling:job.cancelled}))
}
#[tauri::command]
fn stop(state: State<'_, SharedState>) -> Result<Outcome, String> {
    let mut session = state.0.lock().map_err(lock_error)?;
    if let Some(preflight)=session.preflight.as_mut(){preflight.cancelled=true;return Ok(outcome(true,"Preflight cancellation requested. The bounded connection check may finish, but no build will start."));}
    let Some(job) = session.job.as_mut() else { return Ok(outcome(false, "No local run command is active.")); };
    // Even if the child already exited, suppress starting the next deployment stage.
    job.cancelled=true;
    match job.child.kill() {
        Ok(()) => { Ok(outcome(true, "Local process cancellation requested. iPhone apps and WSL child processes are not guaranteed to stop.")) }
        Err(_) => Ok(outcome(false, "Local process could not be interrupted. Cancellation is recorded; no next deployment stage will be started.")),
    }
}

fn check(name: &str, ok: bool, yes: &str, no: &str) -> Check {
    Check { name: name.into(), ok, detail: if ok { yes.into() } else { no.into() } }
}

#[tauri::command]
async fn setup_check(state: State<'_, SharedState>) -> Result<Vec<Check>, String> {
    let path = state.0.lock().map_err(lock_error)?.launch_path.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let host_ok = if cfg!(windows) { xtool::wsl_probe() && xtool::tool_probe(path.as_deref(),"uname",&["-s"]) } else { cfg!(target_os = "linux") };
        let mut results = vec![check("Host environment", host_ok, "Linux execution verified in the selected WSL distribution (or Linux native).", "WSL needs a working Linux distribution. Open the WSL setup guide and finish the first launch.")];
        let probes: [(&str, &str, &[&str], &str, &str); 5] = [
            ("Swift CLI", "swift", &["--version"], "Swift version command succeeded.", "Install Swift in your chosen Linux distribution."),
            ("Swift SDK command", "swift", &["sdk", "list"], "SDK listing command succeeded; installed iOS SDK still needs verification.", "Configure the iOS SDK according to xtool documentation."),
            ("xtool CLI", "xtool", &["--help"], "xtool help command succeeded; signing setup is not inspected.", "Install or configure xtool in the Linux PATH manually."),
            ("USB mux", "usbmuxd", &["--help"], "USB mux command detected; device connection remains unverified.", "Install usbmuxd in your Linux distribution according to the xtool instructions."),
            ("WSL device tools", "pymobiledevice3", &["--help"], "WSL pymobiledevice3 help succeeded.", "Optional WSL device tools; wireless deployment uses a separate Windows installation."),
        ];
        for (name, program, args, yes, no) in probes {
            results.push(check(name, host_ok && xtool::tool_probe(path.as_deref(), program, args), yes, no));
        }
        results.push(check("iOS SDK", host_ok && xtool::ios_sdk_present(path.as_deref()), "The documented darwin SDK identifier is listed; version compatibility and signing still require verification.", "The darwin SDK identifier was not detected. Verify the SDK in your terminal; XDev does not download the authenticated Xcode archive."));
        if cfg!(windows) {
            results.push(check("USB passthrough", xtool::usbipd_probe(), "USBIPD list command succeeded; device attachment is not checked.", "Install or configure USBIPD using Microsoft’s instructions if using USB passthrough."));
            results.push(check("Windows wireless tools", xtool::probe(wireless::pmd(&["--help"]), Duration::from_secs(8)),
                "Native Windows pymobiledevice3 detected. Pairing and developer services are checked separately in Settings.",
                "Install pymobiledevice3 in Windows, not only WSL, then refresh."));
        }
        results.push(check("iPhone deployment", false, "", "USB Hello World and the signed wireless IPA pipeline were demonstrated by the owner on real hardware. Retest GUI deployment."));
        results.push(check("Wi-Fi and preview", false, "", "The owner confirmed the 0.8.1 workflow; verify it on this PC. Userspace connection, preview and touch remain separate tests."));
        results
    }).await.map_err(|_| "Setup check could not complete.".into())
}

pub fn start() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .manage(SharedState::default())
        .manage(wireless::WirelessState::default())
        .manage(user_terminal::TerminalState::default())
        .manage(language_server::LspState::default())
        .setup(|app| {
            tauri::WebviewWindowBuilder::from_config(app.handle(), &app.config().app.windows[0])?
                .on_navigation(|url| {
                    let host = url.host_str();
                    let production = (url.scheme() == "tauri" && host == Some("localhost"))
                        || (matches!(url.scheme(), "http" | "https") && host == Some("tauri.localhost") && url.port().is_none());
                    let development = cfg!(debug_assertions) && url.scheme() == "http" && host == Some("localhost") && url.port() == Some(1420);
                    (production || development) && url.username().is_empty() && url.password().is_none()
                })
                .on_new_window(|_, _| tauri::webview::NewWindowResponse::Deny)
                .build()?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![registration::check_registration, source_control::git_status, source_control::git_action, source_control::git_diff, choose_project, create_project, open_recent, close_project, set_workspace_dirty, confirm_exit, recent_projects::recent_projects, recent_projects::forget_recent, recent_projects::clear_recents, create_file, create_folder, delete_file, refresh_folders, refresh_files, read_file, save_file, run, run_wireless, build_project, build_signed_ipa, deployment_progress, stop, setup_check, marketplace::marketplace_search, marketplace::marketplace_details, marketplace::marketplace_download, device_lab::device_report, device_lab::device_switch, device_lab::device_share, device_preview::capture_device_screen, wireless::wireless_status, wireless::wireless_discover, wireless::wireless_pair, wireless::wireless_connect, wireless::wireless_reconnect, wireless::wireless_disconnect, windows_tools::install_device_tools, windows_tools::device_tools_status, user_terminal::terminal_new, user_terminal::terminal_list, user_terminal::terminal_read, user_terminal::terminal_write, user_terminal::terminal_resize, user_terminal::terminal_close, syntax_check::check_swift, language_server::lsp_start, language_server::lsp_send, language_server::lsp_poll, language_server::lsp_stop, scratch_run::run_swift_scratch, project_search::search_project, upstream::check_xtool_updates, setup_download::stage_xtool, setup_download::activate_xtool, setup_download::open_setup_page, setup_download::choose_xcode_archive, setup_download::open_xtool_setup, formatter::format_swift])
        .on_window_event(|window, event| {
            if window.label()=="main" {
                if let WindowEvent::CloseRequested{api,..}=event {
                    let shared=window.state::<SharedState>();
                    let guard=shared.0.lock().map(|s|!s.allow_exit&&(s.dirty||s.active())).unwrap_or(true);
                    if guard{api.prevent_close();let _=window.emit("xdev-close-requested",());}
                }
            }
            if window.label() == "main" && matches!(event, WindowEvent::Destroyed) {
                language_server::stop_all(&window.state::<language_server::LspState>());
                let shared = window.state::<SharedState>();
                if let Ok(mut session) = shared.0.lock() {
                    if let Some(p)=session.preflight.as_mut(){p.cancelled=true;}
                    if let Some(job) = session.job.as_mut() { let _ = job.child.kill(); job.cancelled = true; }
                };
                user_terminal::shutdown(&window.state::<user_terminal::TerminalState>());
                wireless::shutdown(&window.state::<wireless::WirelessState>());
            }
        })
        .run(tauri::generate_context!())
        .expect("XDev failed to initialize");
}

#[cfg(test)]
mod deployment_output_tests {
    use super::*;
    #[test] fn preflight_reserves_session_and_can_be_cancelled(){
        let mut s=Session::default();assert!(!s.active());
        s.preflight=Some(Preflight{started:Instant::now(),cancelled:false});assert!(s.active());
        s.preflight.as_mut().unwrap().cancelled=true;assert!(s.active());assert!(s.preflight.take().unwrap().cancelled);assert!(!s.active());
        assert!(JobStage::Package.timeout_message().contains("No installation"));
    }
    #[test] fn progress_never_repeats_raw_identifiers_paths_or_diagnostic_text() {
        assert_eq!(safe_progress("[Provisioning] 100%").as_deref(), Some("Provisioning: 100%"));
        assert_eq!(safe_progress("2026 fake-host logger Stage: InstallComplete").as_deref(), Some("Installation: InstallComplete"));
        assert_eq!(safe_progress("/private/name.swift:13:2: error: cannot find 'secret_name' in scope").as_deref(), Some("Compiler error: name or type not found in scope."));
        assert!(safe_progress("token=private Apple ID").is_none());
        assert!(safe_progress("[Signing] 99% secret").is_none());
    }
}
