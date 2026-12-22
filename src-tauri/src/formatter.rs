//! Fixed Swift formatter command, input/output through pipes only. No shell, project execution or file writes.
use std::{io::{Read, Write}, path::Path, process::{Command, Stdio}, sync::mpsc, thread, time::{Duration, Instant}};
const MAX: usize = 2*1024*1024;
fn command_for(project: &Path) -> Result<Command,String> {
    if cfg!(windows) {
        let target=crate::xtool::wsl_target(project.to_str().ok_or("Unsupported project path.")?)?;
        let mut cmd=Command::new("wsl.exe");
        if let Some(distro)=target.distribution {cmd.args(["--distribution",&distro]);}
        cmd.args(["--exec","swift","format"]);
        #[cfg(windows)] {use std::os::windows::process::CommandExt;cmd.creation_flags(0x08000000);}
        Ok(cmd)
    } else if cfg!(target_os="linux") {let mut cmd=Command::new("swift");cmd.arg("format");Ok(cmd)}
    else {Err("Swift formatting requires Windows/WSL or Linux.".into())}
}
fn format(project:&Path, content:String)->Result<String,String>{
    if content.len()>MAX{return Err("Swift source exceeds 2 MiB.".into());}
    let mut command=command_for(project)?;
    let mut child=command.stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::null()).spawn().map_err(|_|"Could not start Swift formatter. Install Swift 6 or later in your WSL environment.")?;
    let (Some(mut input),Some(output))=(child.stdin.take(),child.stdout.take()) else{let _=child.kill();let _=child.wait();return Err("Formatter pipes unavailable.".into());};
    let (tx_in,rx_in)=mpsc::sync_channel(1);thread::spawn(move||{let _=tx_in.send(input.write_all(content.as_bytes()).is_ok());});
    let (tx_out,rx_out)=mpsc::sync_channel(1);thread::spawn(move||{let mut bytes=Vec::new();let result=output.take((MAX+1) as u64).read_to_end(&mut bytes).ok().filter(|_|bytes.len()<=MAX).and_then(|_|String::from_utf8(bytes).ok());let _=tx_out.send(result);});
    let start=Instant::now();loop{match child.try_wait(){
      Ok(Some(exit))=>{if !exit.success()||!rx_in.recv_timeout(Duration::from_secs(1)).unwrap_or(false){return Err("Swift formatting failed. Check Swift 6+ is installed and the source syntax is valid.".into());}return rx_out.recv_timeout(Duration::from_secs(1)).ok().flatten().ok_or_else(||"Formatter output is invalid or too large.".into());},
      Ok(None) if start.elapsed()<Duration::from_secs(15)=>thread::sleep(Duration::from_millis(75)),
      _=>{let _=child.kill();let _=child.wait();return Err("Swift formatting timed out or failed.".into());}
    }}
}
#[tauri::command]
pub(crate) async fn format_swift(state:tauri::State<'_,crate::SharedState>, content:String)->Result<String,String>{
    if content.len()>MAX{return Err("Swift source exceeds 2 MiB.".into());}
    let path=state.0.lock().map_err(crate::lock_error)?.launch_path.clone().ok_or("Open a project first.")?;
    tauri::async_runtime::spawn_blocking(move||format(&path,content)).await.map_err(|_|"Formatter could not complete.".to_owned())?
}
#[cfg(test)]
mod tests{use super::*;#[test]fn fixed_command_arguments(){let sample=if cfg!(windows){Path::new(r"C:\\Some Project")}else{Path::new("/tmp/project")};let cmd=command_for(sample).unwrap();let args=cmd.get_args().map(|x|x.to_string_lossy().to_string()).collect::<Vec<_>>();if cfg!(windows){assert_eq!(args,["--exec","swift","format"]);}else{assert_eq!(args,["format"]);}}}
