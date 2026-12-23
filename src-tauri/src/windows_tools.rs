//! Optional, explicit per-user installation of the external device CLI.
//! Never bundle it, change system PATH, read secrets or replace an existing CLI.
use serde::Serialize;
use std::{env,fs,path::{Path,PathBuf},process::Command,sync::Mutex,time::Duration};
const VERSION: &str = "11.82.0";
static INSTALL_LOCK: Mutex<()> = Mutex::new(());

#[derive(Serialize)]
#[serde(rename_all="camelCase")]
pub(crate) struct ToolStatus {
    supported: bool,
    installed: bool,
    compatible: bool,
    python_ready: bool,
    managed: bool,
    location: Option<String>,
    message: String,
}

fn path_exe(name: &str) -> Option<PathBuf> {
    env::var_os("PATH").into_iter().flat_map(|p|env::split_paths(&p).collect::<Vec<_>>())
        .filter(|p|p.is_absolute()).map(|p|p.join(name)).find(|p|p.is_file())
}
fn managed_root()->Option<PathBuf>{
    let p=PathBuf::from(env::var_os("LOCALAPPDATA")?);
    if !p.is_absolute(){return None;}
    Some(p.join("XDev").join("tools").join("pmd3"))
}
fn managed_exe(root:&Path)->PathBuf{root.join("Scripts").join("pymobiledevice3.exe")}
pub(crate) fn pmd_executable()->PathBuf{
    if !cfg!(windows){return PathBuf::from("pymobiledevice3");}
    if let Some(p)=path_exe("pymobiledevice3.exe"){return p;}
    managed_root().map(|p|managed_exe(&p)).unwrap_or_else(||PathBuf::from("pymobiledevice3.exe"))
}
pub(crate) fn python_executable()->PathBuf{
    let cli=pmd_executable();
    if let Some(p)=cli.parent().map(|p|p.join("python.exe")).filter(|p|p.is_file()){return p;}
    if let Some(p)=cli.parent().and_then(Path::parent).map(|p|p.join("python.exe")).filter(|p|p.is_file()){return p;}
    path_exe("python.exe").unwrap_or_else(||PathBuf::from("python.exe"))
}
fn succeeds(program:&Path,args:&[&str],timeout:u64)->bool{
    let mut c=Command::new(program);c.args(args);
    crate::device_lab::capture(c,Duration::from_secs(timeout),128*1024).is_some()
}
fn supported_python()->Option<PathBuf>{
    let p=path_exe("python.exe")?;
    // Avoid invoking the Store alias when no actual interpreter is installed.
    if p.components().any(|c|c.as_os_str().to_string_lossy().eq_ignore_ascii_case("WindowsApps")){return None;}
    let mut c=Command::new(&p);c.arg("--version");
    let v=crate::device_lab::capture(c,Duration::from_secs(8),1024)?;
    if python_supported(&v){Some(p)}else{None}
}
fn python_supported(v:&str)->bool{
    let Some(v)=v.trim().strip_prefix("Python ")else{return false;};
    let mut parts=v.split('.');
    parts.next()==Some("3")&&parts.next().and_then(|n|n.parse::<u8>().ok()).is_some_and(|n|(13..=14).contains(&n))
}
fn status()->ToolStatus{
    if !cfg!(windows){return ToolStatus{supported:false,installed:false,compatible:false,python_ready:false,managed:false,location:None,message:"Windows device tools require Windows.".into()};}
    let root=managed_root();let p=pmd_executable();
    let installed=p.is_file();
    let compatible=installed&&succeeds(&p,&["remote","pair-host","--help"],12)&&succeeds(&p,&["remote","start-tunnel","--help"],12);
    let managed=root.as_deref().is_some_and(|r|p==managed_exe(r));
    let python_ready=if installed{false}else{supported_python().is_some()};
    let message=if compatible{"Compatible device CLI detected; existing installation kept."}
        else if installed{"Existing CLI found, but wireless commands were not verified. XDev will not overwrite it; update or repair it first."}
        else if python_ready{"Device CLI missing. Install the pinned external package into the local XDev tools environment."}
        else{"Device CLI and a supported Python 3.13/3.14 executable were not found on PATH. Install Python from python.org, then rescan."};
    ToolStatus{supported:true,installed,compatible,python_ready,managed,location:root.map(|p|p.to_string_lossy().into_owned()),message:message.into()}
}
// Reject directory redirection in XDev-managed descendants; never delete existing files.
fn plain_directory(p:&Path)->bool{
    let Ok(meta)=fs::symlink_metadata(p)else{return false;};
    if !meta.is_dir()||meta.file_type().is_symlink(){return false;}
    #[cfg(windows)] {use std::os::windows::fs::MetadataExt;if meta.file_attributes()&0x400!=0{return false;}}
    true
}
fn install()->Result<ToolStatus,String>{
    let _guard=INSTALL_LOCK.try_lock().map_err(|_|"A device tools installation is already active.".to_owned())?;
    if !cfg!(windows){return Err("Device tools installation is available on Windows only.".into());}
    let s=status();
    if s.installed{return Ok(s);}
    let python=supported_python().ok_or("Install Python 3.13 or 3.14 and enable its PATH entry, then rescan.")?;
    let root=managed_root().ok_or("Local application data folder is unavailable.")?;
    let tools=root.parent().ok_or("Tools directory is unavailable.")?;
    let app=tools.parent().ok_or("Application directory is unavailable.")?;
    for p in [app,tools]{
        if !p.exists(){fs::create_dir(p).map_err(|_|"Could not create XDev tools directory.")?;}
        if !plain_directory(p){return Err("Unexpected redirected XDev tools directory. No files changed.".into());}
    }
    let marker=root.join(".xdev-pmd3");
    if root.exists(){
        if !plain_directory(&root)||fs::read_to_string(&marker).ok().as_deref()!=Some(VERSION){return Err("Existing device tools directory is not an XDev-owned installation. No files were replaced.".into());}
    }else{
        fs::create_dir(&root).map_err(|_|"Could not create isolated device tools environment.")?;
        fs::write(&marker,VERSION).map_err(|_|"Could not mark isolated tools directory.")?;
    }
    let vp=root.join("Scripts").join("python.exe");
    if !vp.is_file(){
        let mut c=Command::new(&python);c.args(["-m","venv"]).arg(&root);
        if crate::device_lab::capture(c,Duration::from_secs(120),128*1024).is_none(){return Err("Could not create the isolated Python environment. No existing Python installation was modified.".into());}
    }
    if !plain_directory(&root.join("Scripts"))||!vp.is_file(){return Err("The isolated interpreter was not found or the directory was redirected.".into());}
    let mut c=Command::new(&vp);
    c.args(["-m","pip","--isolated","--disable-pip-version-check","--no-input","install","--index-url","https://pypi.org/simple","--only-binary=:all:","pymobiledevice3==11.82.0"]);
    if crate::device_lab::capture(c,Duration::from_secs(480),512*1024).is_none(){return Err("Device package installation failed or timed out. Check internet access and retry. Existing system tools were not replaced.".into());}
    let s=status();
    if !s.compatible{return Err("Installation ended, but wireless commands could not be verified.".into());}
    Ok(s)
}
#[tauri::command]
pub(crate) async fn device_tools_status()->Result<ToolStatus,String>{
    tauri::async_runtime::spawn_blocking(status).await.map_err(|_|"Device tools detection failed.".to_owned())
}
#[tauri::command]
pub(crate) async fn install_device_tools(confirmed:bool)->Result<ToolStatus,String>{
    if !confirmed{return Err("Confirm external package installation first.".into());}
    tauri::async_runtime::spawn_blocking(install).await.map_err(|_|"Device tools installation could not complete.".to_owned())?
}
#[cfg(test)]mod tests{
    use super::*;
    #[test]fn python_version_gate(){
        assert!(python_supported("Python 3.14.7\r\n"));assert!(python_supported("Python 3.13.1"));
        assert!(!python_supported("Python 3.12.9"));assert!(!python_supported("Python 3.15.0"));assert!(!python_supported("not a python version"));
    }
}
