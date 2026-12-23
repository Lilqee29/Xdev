//! Explicitly trusted standalone Swift scripts, no shell and no persisted output.
//! This is not a sandbox: user code has the permissions of the WSL user.
use serde::Serialize;
use std::{io::{Read,Write},process::{Command,Stdio},sync::{mpsc,Mutex},thread,time::{Duration,Instant}};
static RUN_LOCK:Mutex<()>=Mutex::new(());
#[derive(Serialize)]
pub(crate) struct ScratchResult {ok:bool,output:String,message:String}
fn filtered(text:&str)->String{
    text.lines().take(500).map(|line|{
        let lower=line.to_ascii_lowercase();
        if line.contains('@')||["password","credential","secret","token","apple id","authorization","api_key","api-key","private key"].iter().any(|w|lower.contains(*w)){
            "[sensitive-looking output withheld]".to_owned()
        }else{line.chars().filter(|c|!c.is_control()||*c=='\t').take(1000).collect()}
    }).collect::<Vec<_>>().join("\n")
}
fn run(content:String)->Result<ScratchResult,String>{
    let _guard=RUN_LOCK.try_lock().map_err(|_|"A scratch script is already running.")?;
    if content.len()>256*1024{return Err("Scratch script exceeds 256 KiB.".into());}
    let mut cmd=if cfg!(windows){let mut c=Command::new("wsl.exe");c.args(["--cd","/tmp","--exec","timeout"]);c}else if cfg!(target_os="linux"){let mut c=Command::new("timeout");c.current_dir("/tmp");c}else{return Err("Swift scratch requires WSL or Linux.".into());};
    #[cfg(windows)] {use std::os::windows::process::CommandExt;cmd.creation_flags(0x08000000);}
    let swift=crate::swift_tools::executable(None,"swift");
    let mut child=cmd.args(["--kill-after=2s","15s",&swift,"-"]).stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::null()).spawn().map_err(|_|"Could not start Swift. Verify Swift and GNU timeout in WSL.")?;
    let (Some(mut input),Some(output))=(child.stdin.take(),child.stdout.take())else{let _=child.kill();let _=child.wait();return Err("Scratch process pipes unavailable.".into());};
    thread::spawn(move||{let _=input.write_all(content.as_bytes());});
    let (tx,rx)=mpsc::sync_channel(1);
    thread::spawn(move||{let mut b=Vec::new();let result=output.take(65537).read_to_end(&mut b).ok().map(|_|{let truncated=b.len()>65536;b.truncate(65536);(filtered(&String::from_utf8_lossy(&b)),truncated)});let _=tx.send(result);});
    let start=Instant::now();
    loop{match child.try_wait(){
        Ok(Some(exit))=>{let (output,truncated)=rx.recv_timeout(Duration::from_secs(1)).ok().flatten().ok_or("Scratch output unavailable.")?;
            let message=if exit.success(){"Script completed."}else if matches!(exit.code(),Some(124|137)){"Script timed out."}else{"Script failed. Use Check Code or your local WSL terminal for private compiler details."};
            return Ok(ScratchResult{ok:exit.success(),output,message:format!("{message}{}",if truncated{" Output truncated."}else{""})});}
        Ok(None) if start.elapsed()<Duration::from_secs(22)=>thread::sleep(Duration::from_millis(75)),
        _=>{let _=child.kill();let _=child.wait();return Err("Scratch command timed out or failed. WSL child processes are not guaranteed stopped.".into());}
    }}
}
#[tauri::command]
pub(crate) async fn run_swift_scratch(content:String)->Result<ScratchResult,String>{
    tauri::async_runtime::spawn_blocking(move||run(content)).await.map_err(|_|"Scratch execution failed.".to_owned())?
}
#[cfg(test)]mod tests{use super::*;#[test]fn output_filter(){assert_eq!(filtered("hello\npassword: a\nuser@example.com"),"hello\n[sensitive-looking output withheld]\n[sensitive-looking output withheld]");}}
