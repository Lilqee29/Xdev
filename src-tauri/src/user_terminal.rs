//! User-created PTYs only. Separate from managed deployment processes and MCP.
//! No terminal transcript is written to disk or broadcast to application logs.
use portable_pty::{native_pty_system, Child, CommandBuilder, MasterPty, PtySize};
use serde::Serialize;
use std::{collections::{BTreeMap,VecDeque},io::{Read,Write},path::PathBuf,sync::{Arc,Mutex,mpsc},thread};
const MAX_SESSIONS:usize=6;
const MAX_PENDING:usize=512*1024;
type Buffer=Arc<Mutex<(VecDeque<u8>,bool)>>;
struct Shell {
    label:String, workspace:Option<String>, child:Box<dyn Child+Send+Sync>, master:Box<dyn MasterPty+Send>,
    input:mpsc::SyncSender<Vec<u8>>, output:Buffer,
}
#[derive(Default)]
struct Inner{next:u32,shells:BTreeMap<u32,Shell>}
#[derive(Clone,Default)]
pub(crate) struct TerminalState(Arc<Mutex<Inner>>);
#[derive(Serialize)]
pub(crate) struct ShellInfo{id:u32,label:String,running:bool,workspace:Option<String>}
#[derive(Serialize)]
pub(crate) struct ShellRead{bytes:Vec<u8>,dropped:bool,running:bool}
fn running(shell:&mut Shell)->bool{matches!(shell.child.try_wait(),Ok(None))}
fn size(rows:u16,cols:u16)->PtySize{PtySize{rows:rows.clamp(2,200),cols:cols.clamp(10,400),pixel_width:0,pixel_height:0}}
fn command(kind:&str,project:Option<PathBuf>)->Result<CommandBuilder,String>{
    if !cfg!(windows){return Err("Interactive shell support is available in the Windows desktop.".into());}
    let system=PathBuf::from(std::env::var_os("SystemRoot").ok_or("Windows system directory unavailable.")?).join("System32");
    let mut cmd=match kind {
        "powershell"=>{let mut cmd=CommandBuilder::new(system.join("WindowsPowerShell").join("v1.0").join("powershell.exe"));cmd.args(["-NoLogo","-NoProfile"]);if let Some(path)=project.as_ref(){cmd.cwd(path);}else if let Some(home)=std::env::var_os("USERPROFILE").map(PathBuf::from).filter(|p|p.is_dir()){cmd.cwd(home);}cmd},
        "wsl"=>{let mut cmd=CommandBuilder::new(system.join("wsl.exe"));if let Some(path)=project.as_ref(){
            let target=crate::xtool::wsl_target(path.to_str().ok_or("Unsupported project path.")?)?;
            if let Some(distro)=target.distribution{cmd.args(["--distribution",&distro]);}
            cmd.args(["--cd",&target.directory]);
        }else{cmd.args(["--cd","~"]);}cmd},
        _=>return Err("Choose PowerShell or WSL.".into())
    };
    cmd.env("TERM","xterm-256color");
    Ok(cmd)
}
fn launch(state:TerminalState,kind:String,project:Option<PathBuf>,rows:u16,cols:u16)->Result<ShellInfo,String>{
    let mut inner=state.0.lock().map_err(crate::lock_error)?;
    if inner.shells.len()>=MAX_SESSIONS{return Err("Close a terminal before opening another (maximum six).".into());}
    let pair=native_pty_system().openpty(size(rows,cols)).map_err(|_|"Could not create Windows pseudoterminal.")?;
    let mut reader=pair.master.try_clone_reader().map_err(|_|"Could not open terminal output.")?;
    let mut writer=pair.master.take_writer().map_err(|_|"Could not open terminal input.")?;
    let workspace=project.as_ref().map(|p|p.file_name().unwrap_or(p.as_os_str()).to_string_lossy().into_owned());
    let child=pair.slave.spawn_command(command(&kind,project)?).map_err(|_|"Could not start the selected shell.")?;
    drop(pair.slave);
    let output:Buffer=Arc::new(Mutex::new((VecDeque::new(),false)));
    let buffer=output.clone();
    thread::spawn(move||{
        let mut bytes=[0u8;8192];
        while let Ok(n)=reader.read(&mut bytes){
            if n==0{break;}
            let Ok(mut b)=buffer.lock() else{break;};
            let excess=(b.0.len()+n).saturating_sub(MAX_PENDING);
            if excess>0{b.0.drain(..excess);b.1=true;}
            b.0.extend(&bytes[..n]);
        }
    });
    let (tx,rx)=mpsc::sync_channel::<Vec<u8>>(64);
    thread::spawn(move||while let Ok(data)=rx.recv(){if writer.write_all(&data).and_then(|_|writer.flush()).is_err(){break;}});
    inner.next=inner.next.checked_add(1).ok_or("Terminal session limit reached.")?;
    let id=inner.next;
    let label=if kind=="wsl"{"WSL"}else{"PowerShell"}.to_owned();
    inner.shells.insert(id,Shell{label:label.clone(),workspace:workspace.clone(),child,master:pair.master,input:tx,output});
    Ok(ShellInfo{id,label,running:true,workspace})
}
#[tauri::command]
pub(crate) async fn terminal_new(state:tauri::State<'_,TerminalState>,session:tauri::State<'_,crate::SharedState>,kind:String,confirmed:bool,rows:u16,cols:u16)->Result<ShellInfo,String>{
    if !confirmed{return Err("Confirm opening a local interactive shell first.".into());}
    let project={let s=session.0.lock().map_err(crate::lock_error)?;
        if let Some(path)=s.launch_path.as_ref(){
            if Some(crate::workspace::canonical_root(path)?)!=s.root{return Err("Workspace changed. Reopen it before starting a terminal.".into());}
        }
        s.launch_path.clone()};
    let shared=state.inner().clone();
    tauri::async_runtime::spawn_blocking(move||launch(shared,kind,project,rows,cols)).await.map_err(|_|"Terminal worker ended.".to_owned())?
}
#[tauri::command]
pub(crate) fn terminal_list(state:tauri::State<'_,TerminalState>)->Result<Vec<ShellInfo>,String>{
    let mut inner=state.0.lock().map_err(crate::lock_error)?;
    Ok(inner.shells.iter_mut().map(|(id,s)|ShellInfo{id:*id,label:s.label.clone(),workspace:s.workspace.clone(),running:running(s)}).collect())
}
#[tauri::command]
pub(crate) fn terminal_read(state:tauri::State<'_,TerminalState>,id:u32)->Result<ShellRead,String>{
    let mut inner=state.0.lock().map_err(crate::lock_error)?;
    let shell=inner.shells.get_mut(&id).ok_or("Terminal no longer exists.")?;
    let live=running(shell);
    let mut buffer=shell.output.lock().map_err(crate::lock_error)?;
    let n=buffer.0.len().min(64*1024);
    let bytes=buffer.0.drain(..n).collect();
    let dropped=std::mem::take(&mut buffer.1);
    Ok(ShellRead{bytes,dropped,running:live})
}
#[tauri::command]
pub(crate) fn terminal_write(state:tauri::State<'_,TerminalState>,id:u32,data:String)->Result<(),String>{
    if data.len()>16384{return Err("Terminal input exceeds 16 KiB.".into());}
    let inner=state.0.lock().map_err(crate::lock_error)?;
    inner.shells.get(&id).ok_or("Terminal no longer exists.")?.input.try_send(data.into_bytes()).map_err(|_|"Terminal input queue is busy or closed.".into())
}
#[tauri::command]
pub(crate) fn terminal_resize(state:tauri::State<'_,TerminalState>,id:u32,rows:u16,cols:u16)->Result<(),String>{
    let inner=state.0.lock().map_err(crate::lock_error)?;
    inner.shells.get(&id).ok_or("Terminal no longer exists.")?.master.resize(size(rows,cols)).map_err(|_|"Could not resize the shell.".into())
}
#[tauri::command]
pub(crate) async fn terminal_close(state:tauri::State<'_,TerminalState>,id:u32)->Result<(),String>{
    let shared=state.inner().clone();
    tauri::async_runtime::spawn_blocking(move||{
        let shell=shared.0.lock().map_err(crate::lock_error)?.shells.remove(&id);
        if let Some(mut shell)=shell{let _=shell.child.kill();}
        Ok(())
    }).await.map_err(|_|"Terminal close failed.".to_owned())?
}
pub(crate) fn shutdown(state:&TerminalState){
    if let Ok(mut inner)=state.0.lock(){for (_,mut s) in std::mem::take(&mut inner.shells){let _=s.child.kill();}}
}
#[cfg(test)]mod tests{use super::*;#[test]fn clamps_dimensions(){let s=size(0,1000);assert_eq!((s.rows,s.cols),(2,400));}}
