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

use serde::Serialize;
use std::{path::PathBuf, process::Child, sync::{Arc, Mutex}, thread, time::Duration};
use tauri::{AppHandle, Emitter, Manager, State, WindowEvent};
use tauri_plugin_dialog::DialogExt;

#[derive(Clone, Default)]
struct SharedState(Arc<Mutex<Session>>);
#[derive(Default)]
struct Session {
    root: Option<PathBuf>,
    launch_path: Option<PathBuf>,
    job: Option<Job>,
}
struct Job { child: Child, cancelled: bool, build_only: bool }

#[derive(Serialize)]
struct Project { root: String, files: Vec<String>, folders:Vec<String> }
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
    if state.0.lock().map_err(lock_error)?.job.is_some() {
        return Err("Cancel or finish the active command before changing projects.".into());
    }
    let selected = tauri::async_runtime::spawn_blocking(move || app.dialog().file().blocking_pick_folder())
        .await.map_err(|_| "Folder dialog could not be opened.")?;
    let Some(selected) = selected else { return Ok(None); };
    let path = selected.into_path().map_err(|_| "Select a local filesystem folder.")?;
    let root = workspace::canonical_root(&path)?;
    let files = workspace::list_files(&root);
    let folders=workspace::list_folders(&root);
    let display = path.to_string_lossy().to_string();
    let mut session = state.0.lock().map_err(lock_error)?;
    if session.job.is_some() { return Err("Command started while choosing a folder; please try again after it completes.".into()); }
    language_server::stop_all(&lsp);
    session.root = Some(root);
    session.launch_path = Some(path);
    Ok(Some(Project { root: display, files, folders }))
}

#[tauri::command]
async fn create_project(app:AppHandle,state:State<'_,SharedState>,lsp:State<'_,language_server::LspState>,name:String)->Result<Option<Project>,String>{
    if !project_create::valid_name(&name){return Err("Use a valid project name.".into());}
    if state.0.lock().map_err(lock_error)?.job.is_some(){return Err("Finish the active command first.".into());}
    let selected=tauri::async_runtime::spawn_blocking(move||app.dialog().file().blocking_pick_folder()).await.map_err(|_|"Folder dialog failed.")?;
    let Some(selected)=selected else{return Ok(None);};
    let parent=selected.into_path().map_err(|_|"Choose a local folder.")?;
    let mut session=state.0.lock().map_err(lock_error)?;
    if session.job.is_some(){return Err("Finish the active command first.".into());}
    let path=project_create::create(&parent,&name)?;
    // Preserve the user's original path representation for WSL translation.
    let launch=parent.join(&name);
    let root=workspace::canonical_root(&path)?;
    let files=workspace::list_files(&root);
    let folders=workspace::list_folders(&root);
    language_server::stop_all(&lsp);
    session.root=Some(root);session.launch_path=Some(launch.clone());
    Ok(Some(Project{root:launch.to_string_lossy().to_string(),files,folders}))
}
#[tauri::command]
fn create_file(state:State<'_,SharedState>,path:String)->Result<Vec<String>,String>{
    let session=state.0.lock().map_err(lock_error)?;
    if session.job.is_some(){return Err("Finish the active command first.".into());}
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
    if session.job.is_some(){return Err("Finish the active command first.".into());}
    let root=session.root.as_deref().ok_or("Open a project first.")?;
    if workspace::canonical_root(session.launch_path.as_deref().ok_or("Open a project again.")?)?!=root{return Err("Project directory changed.".into());}
    workspace::create_folder(root,&path)?;
    Ok(workspace::list_folders(root))
}
#[tauri::command]
fn delete_file(state:State<'_,SharedState>,path:String,expected:String)->Result<Vec<String>,String>{
    let session=state.0.lock().map_err(lock_error)?;
    if session.job.is_some(){return Err("Finish the active command first.".into());}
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
    workspace::read_text(session.root.as_deref().ok_or("Open a project folder first.")?, &path)
}

#[tauri::command]
fn save_file(state: State<'_, SharedState>, path: String, content: String, expected: String) -> Result<(), String> {
    let session = state.0.lock().map_err(lock_error)?;
    let root = session.root.as_deref().ok_or("Open a project folder first.")?;
    let launch = session.launch_path.as_deref().ok_or("Choose the project again.")?;
    if workspace::canonical_root(launch)? != root { return Err("Project directory changed. Open it again before saving.".into()); }
    workspace::save_text(root, &path, &content, &expected)
}

fn deployment_monitor(app: AppHandle, shared: SharedState) {
    thread::spawn(move || loop {
        let Ok(mut session) = shared.0.lock() else { return; };
        let Some(job) = session.job.as_mut() else { return; };
        match job.child.try_wait() {
            Ok(None) => { drop(session); thread::sleep(Duration::from_millis(150)); }
            Ok(Some(exit)) => {
                let was_cancelled = job.cancelled;
                let build_only=job.build_only;
                session.job = None;
                if was_cancelled {
                    emit_status(&app, "cancelled");
                    emit_log(&app, "Local run command ended. XDev did not verify that the iPhone app or any WSL child processes stopped.");
                } else if exit.success() {
                    emit_status(&app, "completed");
                    emit_log(&app, if build_only {"Build-only command completed successfully; no phone deployment requested."}else{"xtool dev exited successfully. Confirm the application opened on the iPhone."});
                } else {
                    emit_status(&app, "failed");
                    emit_log(&app, &format!("xtool dev failed (exit code {}). Use your local terminal to inspect the full output privately.", exit.code().map_or_else(|| "unknown".to_string(), |code| code.to_string())));
                }
                return;
            }
            Err(_) => {
                let _ = job.child.kill();
                session.job = None;
                emit_status(&app, "failed");
                emit_log(&app, "XDev could not monitor the local command. Inspect your WSL terminal before retrying.");
                return;
            }
        }
    });
}

#[tauri::command]
fn run(app: AppHandle, state: State<'_, SharedState>) -> Result<Outcome, String> { start_project(app,state,false) }
#[tauri::command]
fn build_project(app:AppHandle,state:State<'_,SharedState>)->Result<Outcome,String>{start_project(app,state,true)}
fn start_project(app:AppHandle,state:State<'_,SharedState>,build_only:bool)->Result<Outcome,String>{
    let mut session = state.0.lock().map_err(lock_error)?;
    if session.job.is_some() { return Ok(outcome(false, "A run command is already active.")); }
    let Some(root) = session.root.as_deref() else { return Ok(outcome(false, "Open a project folder first.")); };
    let Some(path) = session.launch_path.as_deref() else { return Ok(outcome(false, "Choose the project again.")); };
    if workspace::canonical_root(path)? != root {
        return Ok(outcome(false, "Project folder changed. Open it again before running."));
    }
    if workspace::confined_file(root, "Package.swift").is_err() || workspace::confined_file(root, "xtool.yml").is_err() {
        return Ok(outcome(false, "Choose an xtool project containing Package.swift and xtool.yml at its root."));
    }
    // Native spawn: fixed command and argument array, no shell concatenation and no auth stdin.
    let mut command = if build_only {xtool::project_command(path,true)?}else{xtool::deployment_command(path)?};
    if let Ok(child) = command.spawn() {
        session.job = Some(Job { child, cancelled: false, build_only });
        emit_status(&app, "running");
        emit_log(&app, if build_only {"Started xtool dev build. Raw compiler output is withheld; inspect the local terminal for detailed build diagnostics."}else{"Started xtool dev in the selected project. Connect and trust your iPhone; raw command output is withheld to protect credentials."});
        let shared = state.inner().clone();
        drop(session);
        deployment_monitor(app, shared);
        Ok(outcome(true, if build_only {"Build-only command started."}else{"Run command started; deployment is not yet verified."}))
    } else {
        emit_status(&app, "failed");
        emit_log(&app, "Could not start xtool dev. Verify WSL and xtool in your terminal, then try the setup check.");
        Ok(outcome(false, "Could not start xtool dev."))
    }
}

#[tauri::command]
fn stop(state: State<'_, SharedState>) -> Result<Outcome, String> {
    let mut session = state.0.lock().map_err(lock_error)?;
    let Some(job) = session.job.as_mut() else { return Ok(outcome(false, "No local run command is active.")); };
    match job.child.kill() {
        Ok(()) => { job.cancelled = true; Ok(outcome(true, "Local process cancellation requested. iPhone apps and WSL child processes are not guaranteed to stop.")) }
        Err(_) => Ok(outcome(false, "Unable to cancel the local process. It may have already finished.")),
    }
}

fn check(name: &str, ok: bool, yes: &str, no: &str) -> Check {
    Check { name: name.into(), ok, detail: if ok { yes.into() } else { no.into() } }
}

#[tauri::command]
async fn setup_check(state: State<'_, SharedState>) -> Result<Vec<Check>, String> {
    let path = state.0.lock().map_err(lock_error)?.launch_path.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let host_ok = if cfg!(windows) { xtool::wsl_probe() } else { cfg!(target_os = "linux") };
        let mut results = vec![check("Host environment", host_ok, "WSL status command succeeded (or Linux native).", "Install WSL and configure a Linux distribution manually.")];
        let probes: [(&str, &str, &[&str], &str, &str); 5] = [
            ("Swift CLI", "swift", &["--version"], "Swift version command succeeded.", "Install Swift in your chosen Linux distribution."),
            ("Swift SDK command", "swift", &["sdk", "list"], "SDK listing command succeeded; installed iOS SDK still needs verification.", "Configure the iOS SDK according to xtool documentation."),
            ("xtool CLI", "xtool", &["--help"], "xtool help command succeeded; signing setup is not inspected.", "Install or configure xtool in the Linux PATH manually."),
            ("USB mux", "usbmuxd", &["--help"], "USB mux command detected; device connection remains unverified.", "Install usbmuxd in your Linux distribution according to the xtool instructions."),
            ("Device tools", "pymobiledevice3", &["--help"], "pymobiledevice3 help succeeded; mirroring has not been tested.", "Optional: install pymobiledevice3 separately to investigate device control."),
        ];
        for (name, program, args, yes, no) in probes {
            results.push(check(name, host_ok && xtool::tool_probe(path.as_deref(), program, args), yes, no));
        }
        results.push(check("iOS SDK", host_ok && xtool::ios_sdk_present(path.as_deref()), "The documented darwin SDK identifier is listed; version compatibility and signing still require verification.", "The darwin SDK identifier was not detected. Verify the SDK in your terminal; XDev does not download the authenticated Xcode archive."));
        if cfg!(windows) { results.push(check("USB passthrough", xtool::usbipd_probe(), "USBIPD list command succeeded; device attachment is not checked.", "Install or configure USBIPD using Microsoft’s instructions if using USB passthrough.")); }
        results.push(check("iPhone deployment", false, "", "Requires an unlocked, trusted iPhone and a real deployment test. USB was demonstrated by the owner from the terminal."));
        results.push(check("Wi-Fi and preview", false, "", "Experimental: discovery, wireless deployment, screen mirroring and touch control require manual tests."));
        results
    }).await.map_err(|_| "Setup check could not complete.".into())
}

pub fn start() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(SharedState::default())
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
        .invoke_handler(tauri::generate_handler![choose_project, create_project, create_file, create_folder, delete_file, refresh_folders, refresh_files, read_file, save_file, run, build_project, stop, setup_check, marketplace::marketplace_search, device_lab::device_report, device_lab::device_switch, syntax_check::check_swift, language_server::lsp_start, language_server::lsp_send, language_server::lsp_poll, language_server::lsp_stop, scratch_run::run_swift_scratch, project_search::search_project, upstream::check_xtool_updates, setup_download::stage_xtool, formatter::format_swift])
        .on_window_event(|window, event| {
            if window.label() == "main" && matches!(event, WindowEvent::Destroyed) {
                language_server::stop_all(&window.state::<language_server::LspState>());
                let shared = window.state::<SharedState>();
                if let Ok(mut session) = shared.0.lock() {
                    if let Some(job) = session.job.as_mut() { let _ = job.child.kill(); job.cancelled = true; }
                };
            }
        })
        .run(tauri::generate_context!())
        .expect("XDev failed to initialize");
}
