//! Parse only; no source execution, project build scripts, or raw compiler logs.
use serde::Serialize;
use std::{io::{Read,Write},process::{Command,Stdio},sync::mpsc,thread,time::{Duration,Instant}};
#[derive(Serialize,Debug,PartialEq)]
pub(crate) struct Diagnostic { line:u32, column:u32, severity:String, message:String }
#[derive(Serialize)]
pub(crate) struct CheckResult { diagnostics:Vec<Diagnostic>, ok:bool }
fn parse_diagnostics(text:&str)->Vec<Diagnostic>{
    text.lines().filter_map(|line|{
        // Swift stdin diagnostics have the fixed prefix <stdin>:line:column: severity:
        let rest=line.strip_prefix("<stdin>:").or_else(||line.strip_prefix("-:"))?;
        let mut fields=rest.splitn(4,':');
        let l=fields.next()?.parse::<u32>().ok()?.max(1);
        let c=fields.next()?.parse::<u32>().ok()?.max(1);
        let severity=fields.next()?.trim();
        if severity!="error"&&severity!="warning"{return None;}
        // Don't return compiler text: it can include arbitrary source literals.
        let detail=fields.next().unwrap_or("").trim();
        let fixed=["expected expression","expected declaration","expected identifier","expected type","expected pattern","unterminated string literal","consecutive statements on a line must be separated by","extraneous '}' at top level","expected '}'","expected ')'","expected ']'","expected '{'"];
        let message=fixed.into_iter().find(|prefix|detail.starts_with(*prefix)).unwrap_or(if severity=="error"{"Swift parser reported a syntax error here."}else{"Swift parser reported a warning here."});
        Some(Diagnostic{line:l,column:c,severity:severity.into(),message:message.into()})
    }).take(100).collect()
}
fn run(content:String,distro:Option<String>)->Result<CheckResult,String>{
    if content.len()>2*1024*1024{return Err("Source exceeds 2 MiB.".into());}
    let mut cmd=if cfg!(windows){let mut c=Command::new("wsl.exe");if let Some(d)=distro{c.args(["--distribution",&d]);}c.args(["--exec","swiftc"]);c}else{Command::new("swiftc")};
    #[cfg(windows)] {use std::os::windows::process::CommandExt;cmd.creation_flags(0x08000000);}
    let mut child=cmd.args(["-frontend","-parse","-"]).stdin(Stdio::piped()).stdout(Stdio::null()).stderr(Stdio::piped()).spawn().map_err(|_|"Swift compiler unavailable. Complete WSL and Swift setup.")?;
    let (Some(mut input),Some(err))=(child.stdin.take(),child.stderr.take())else{let _=child.kill();let _=child.wait();return Err("Compiler pipes unavailable.".into());};
    thread::spawn(move||{let _=input.write_all(content.as_bytes());});
    let (tx,rx)=mpsc::sync_channel(1);
    thread::spawn(move||{let mut b=Vec::new();let result=err.take(262145).read_to_end(&mut b).ok().filter(|_|b.len()<=262144).and_then(|_|String::from_utf8(b).ok()).map(|s|parse_diagnostics(&s));let _=tx.send(result);});
    let start=Instant::now();
    loop{match child.try_wait(){
        Ok(Some(exit))=>{let diagnostics=rx.recv_timeout(Duration::from_secs(1)).ok().flatten().ok_or("Compiler diagnostic output unavailable.")?;
            if !exit.success()&&diagnostics.is_empty(){return Err("Swift parse failed without a recognized source diagnostic. Check your WSL Swift installation.".into());}
            return Ok(CheckResult{diagnostics,ok:exit.success()});}
        Ok(None) if start.elapsed()<Duration::from_secs(15)=>thread::sleep(Duration::from_millis(75)),
        _=>{let _=child.kill();let _=child.wait();return Err("Swift syntax check timed out or failed.".into());}
    }}
}
#[tauri::command]
pub(crate) async fn check_swift(state:tauri::State<'_,crate::SharedState>,content:String,scratch:bool)->Result<CheckResult,String>{
    let distro=if cfg!(windows)&&!scratch{
        let path=state.0.lock().map_err(crate::lock_error)?.launch_path.clone().ok_or("Open a project first.")?;
        crate::xtool::wsl_target(path.to_str().ok_or("Unsupported project path.")?)?.distribution
    }else{None};
    tauri::async_runtime::spawn_blocking(move||run(content,distro)).await.map_err(|_|"Syntax check could not complete.".to_owned())?
}
#[cfg(test)]
mod tests{
    use super::*;
    #[test]fn parser_only_returns_positions(){let result=parse_diagnostics("<stdin>:2:7: error: arbitrary literal\nsource text\n<other>:2:1: error: ignored\n<stdin>:3:4: warning: secret text");assert_eq!(result.len(),2);assert_eq!(result[0].line,2);assert_eq!(result[1].severity,"warning");assert!(!result[0].message.contains("literal"));}
}
