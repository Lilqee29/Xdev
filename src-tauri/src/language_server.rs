//! Opt-in, bounded stdio bridge for the system SourceKit-LSP. No shell, no TCP listener.
use serde::Serialize;
use serde_json::{json,Value};
use std::{io::{Read,Write,BufReader},path::{Path,PathBuf},process::{Child,ChildStdin,Command,Stdio},sync::{Arc,Mutex,mpsc,atomic::{AtomicU64,Ordering}},thread,time::{Duration,Instant}};
const MAX_FRAME:usize=4*1024*1024;
static NEXT_ID:AtomicU64=AtomicU64::new(1);
#[derive(Default)]
pub(crate) struct LspState(Mutex<Option<Server>>);
struct Server { id:u64, root:PathBuf, uri:String, child:Child, input:Arc<Mutex<ChildStdin>>, output:mpsc::Receiver<Value> }
impl Drop for Server {fn drop(&mut self){let _=self.child.kill();let _=self.child.wait();}}
#[derive(Serialize)]
#[serde(rename_all="camelCase")]
pub(crate) struct Started {session_id:u64,root_uri:String}
#[derive(Serialize)]
pub(crate) struct Polled {messages:Vec<Value>,running:bool}

fn command(path:&Path,program:&str)->Result<Command,String>{
    if cfg!(windows){
        let t=crate::xtool::wsl_target(path.to_str().ok_or("Unsupported project path.")?)?;
        let mut c=Command::new("wsl.exe");
        if let Some(d)=&t.distribution{c.args(["--distribution",d]);}
        let resolved=if program=="sourcekit-lsp"{crate::swift_tools::executable(t.distribution.as_deref(),program)}else{program.to_owned()};
        c.args(["--cd",&t.directory,"--exec",&resolved]);
        #[cfg(windows)] {use std::os::windows::process::CommandExt;c.creation_flags(0x08000000);}
        Ok(c)
    }else if cfg!(target_os="linux"){let mut c=Command::new(program);c.current_dir(path);Ok(c)}
    else{Err("SourceKit-LSP requires Windows/WSL or Linux.".into())}
}
fn cwd(path:&Path)->Result<String,String>{
    let mut child=command(path,"pwd")?.stdin(Stdio::null()).stdout(Stdio::piped()).stderr(Stdio::null()).spawn().map_err(|_|"Could not resolve the WSL project directory.")?;
    let Some(out)=child.stdout.take()else{let _=child.kill();let _=child.wait();return Err("Directory probe unavailable.".into());};
    let (tx,rx)=mpsc::sync_channel(1);
    thread::spawn(move||{let mut b=Vec::new();let r=out.take(16385).read_to_end(&mut b).ok().filter(|_|b.len()<=16384).and_then(|_|String::from_utf8(b).ok());let _=tx.send(r);});
    let start=Instant::now();
    loop{match child.try_wait(){
        Ok(Some(s)) if s.success()=>{let value=rx.recv_timeout(Duration::from_secs(1)).ok().flatten().ok_or("WSL directory unavailable.")?;let p=value.trim_end_matches(['\r','\n']);if !p.starts_with('/')||p.chars().any(|c|c.is_control()){return Err("Invalid WSL project directory.".into());}return Ok(p.to_owned());}
        Ok(None) if start.elapsed()<Duration::from_secs(8)=>thread::sleep(Duration::from_millis(50)),
        _=>{let _=child.kill();let _=child.wait();return Err("WSL directory probe failed.".into());}
    }}
}
fn file_uri(path:&str)->String{
    let mut result=String::from("file://");for b in path.bytes(){if b.is_ascii_alphanumeric()||matches!(b,b'/'|b'-'|b'_'|b'.'|b'~'){result.push(b as char);}else{result.push_str(&format!("%{b:02X}"));}}
    result.trim_end_matches('/').to_owned()
}
fn write_frame(out:&mut impl Write,value:&Value)->Result<(),String>{
    let bytes=serde_json::to_vec(value).map_err(|_|"Invalid protocol message.")?;
    if bytes.len()>MAX_FRAME{return Err("Language server message exceeds limit.".into());}
    write!(out,"Content-Length: {}\r\n\r\n",bytes.len()).and_then(|_|out.write_all(&bytes)).and_then(|_|out.flush()).map_err(|_|"Language server input closed.".into())
}
fn read_frame(input:&mut impl Read)->Result<Option<Value>,String>{
    let mut header=Vec::new();let mut b=[0u8;1];
    while !header.ends_with(b"\r\n\r\n"){
        match input.read(&mut b){Ok(0) if header.is_empty()=>return Ok(None),Ok(0)=>return Err("Incomplete language server header.".into()),Ok(_)=>header.push(b[0]),Err(_)=>return Err("Language server stream closed.".into())}
        if header.len()>8192{return Err("Language server header too large.".into());}
    }
    let h=std::str::from_utf8(&header).map_err(|_|"Invalid protocol header.")?;
    let lengths:Vec<_>=h.lines().filter_map(|s|s.split_once(':')).filter(|(k,_)|k.eq_ignore_ascii_case("Content-Length")).collect();
    if lengths.len()!=1{return Err("Invalid protocol length.".into());}
    let len=lengths[0].1.trim().parse::<usize>().map_err(|_|"Invalid protocol length.")?;
    if len==0||len>MAX_FRAME{return Err("Language server message exceeds limit.".into());}
    let mut bytes=vec![0;len];input.read_exact(&mut bytes).map_err(|_|"Incomplete protocol message.")?;
    serde_json::from_slice(&bytes).map(Some).map_err(|_|"Invalid language server JSON.".into())
}
fn child_uri(root:&str,uri:&str)->bool{
    let Some(rest)=uri.strip_prefix(root).and_then(|s|s.strip_prefix('/'))else{return false;};
    if rest.is_empty()||rest.contains(['?','#','\\']){return false;}
    // Decode percent escapes before testing the relative path. The frontend encodes each segment.
    let mut decoded=Vec::new();let mut i=0;let b=rest.as_bytes();
    while i<b.len(){if b[i]==b'%' {if i+2>=b.len(){return false;}let Ok(s)=std::str::from_utf8(&b[i+1..i+3])else{return false;};let Ok(v)=u8::from_str_radix(s,16)else{return false;};decoded.push(v);i+=3;}else{decoded.push(b[i]);i+=1;}}
    let Ok(s)=std::str::from_utf8(&decoded)else{return false;};
    s.ends_with(".swift")&&!s.contains(['\\',':'])&&!s.chars().any(|c|c.is_control())&&s.split('/').all(|p|!p.is_empty()&&!p.starts_with('.')&&!matches!(p,"node_modules"|"build"|"dist"|"target"|"credentials"|"secrets")&&!["password","credential","secret","token","keychain"].iter().any(|x|p.to_ascii_lowercase().contains(*x)))
}
fn allowed_message(root:&str,v:&Value)->bool{
    if v.get("jsonrpc").and_then(Value::as_str)!=Some("2.0"){return false;}
    let Some(method)=v.get("method").and_then(Value::as_str)else{return false;};
    let p=&v["params"];
    match method{
        "initialize"=>v["id"].as_u64().is_some()&&p["rootUri"].as_str()==Some(root)&&p["workspaceFolders"].as_array().is_some_and(|a|a.len()==1&&a[0]["uri"].as_str()==Some(root)),
        "initialized"=>true,
        "textDocument/didOpen"|"textDocument/didChange"|"textDocument/didClose"|"textDocument/didSave"|"textDocument/completion"|"textDocument/definition"|"textDocument/references"|"textDocument/hover"=>p["textDocument"]["uri"].as_str().is_some_and(|uri|child_uri(root,uri)),
        _=>false
    }
}
fn start_server(path:&Path,root:PathBuf)->Result<Server,String>{
    let uri=file_uri(&cwd(path)?);
    if uri=="file:"||uri=="file://"{return Err("Select a project subdirectory, not the filesystem root.".into());}
    let mut child=command(path,"sourcekit-lsp")?.stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::null()).spawn().map_err(|_|"SourceKit-LSP unavailable. Verify Swift toolchain in WSL.")?;
    let (Some(input),Some(output))=(child.stdin.take(),child.stdout.take())else{let _=child.kill();let _=child.wait();return Err("Language server pipes unavailable.".into());};
    let input=Arc::new(Mutex::new(input));let writer=input.clone();
    let (tx,rx)=mpsc::sync_channel(64);
    let response_uri=uri.clone();
    thread::spawn(move||{
        let mut reader=BufReader::new(output);
        while let Ok(Some(message))=read_frame(&mut reader){
            if let Some(method)=message["method"].as_str(){
                if let Some(id)=message.get("id"){
                    let answer=match method{
                        "workspace/configuration"=>{let n=message["params"]["items"].as_array().map_or(0,|x|x.len().min(100));json!({"jsonrpc":"2.0","id":id,"result":vec![Value::Null;n]})},
                        "workspace/workspaceFolders"=>json!({"jsonrpc":"2.0","id":id,"result":[{"uri":response_uri,"name":"XDev"}]}),
                        _=>json!({"jsonrpc":"2.0","id":id,"error":{"code":-32601,"message":"Unsupported client request"}})
                    };
                    if let Ok(mut w)=writer.lock(){if write_frame(&mut *w,&answer).is_err(){break;}}else{break;}
                }else if method=="textDocument/publishDiagnostics"&&message["params"]["uri"].as_str().is_some_and(|u|child_uri(&response_uri,u)){
                    if tx.try_send(message).is_err(){break;}
                }
            }else if message["id"].as_u64().is_some()&&tx.try_send(message).is_err(){break;}
        }
    });
    Ok(Server{id:NEXT_ID.fetch_add(1,Ordering::Relaxed),root,uri,child,input,output:rx})
}
#[tauri::command]
pub(crate) async fn lsp_start(state:tauri::State<'_,crate::SharedState>,lsp:tauri::State<'_,LspState>)->Result<Started,String>{
    let (root,path)={let s=state.0.lock().map_err(crate::lock_error)?;(s.root.clone().ok_or("Open a project first.")?,s.launch_path.clone().ok_or("Open a project first.")?)};
    if crate::workspace::canonical_root(&path)?!=root{return Err("Reopen the project folder.".into());}
    if crate::workspace::confined_file(&root,"Package.swift").is_err(){return Err("Open a SwiftPM project containing Package.swift first.".into());}
    let original=root.clone();
    let server=tauri::async_runtime::spawn_blocking(move||start_server(&path,root)).await.map_err(|_|"Language server startup failed.")??;
    if state.0.lock().map_err(crate::lock_error)?.root.as_ref()!=Some(&original){return Err("Project changed during language server startup.".into());}
    let result=Started{session_id:server.id,root_uri:server.uri.clone()};
    *lsp.0.lock().map_err(crate::lock_error)?=Some(server);Ok(result)
}
#[tauri::command]
pub(crate) async fn lsp_send(state:tauri::State<'_,crate::SharedState>,lsp:tauri::State<'_,LspState>,session_id:u64,message:Value)->Result<(),String>{
    let root=state.0.lock().map_err(crate::lock_error)?.root.clone();
    let input={let hold=lsp.0.lock().map_err(crate::lock_error)?;let s=hold.as_ref().filter(|s|s.id==session_id&&Some(&s.root)==root.as_ref()).ok_or("Language server session closed.")?;
    if !allowed_message(&s.uri,&message){return Err("Unsupported language server message.".into());}s.input.clone()};
    tauri::async_runtime::spawn_blocking(move||{let mut w=input.lock().map_err(crate::lock_error)?;write_frame(&mut *w,&message)}).await.map_err(|_|"Language server send failed.")?
}
#[tauri::command]
pub(crate) fn lsp_poll(state:tauri::State<'_,crate::SharedState>,lsp:tauri::State<'_,LspState>,session_id:u64)->Result<Polled,String>{
    let root=state.0.lock().map_err(crate::lock_error)?.root.clone();
    let mut hold=lsp.0.lock().map_err(crate::lock_error)?;
    let Some(s)=hold.as_mut().filter(|s|s.id==session_id&&Some(&s.root)==root.as_ref())else{return Ok(Polled{messages:vec![],running:false});};
    let mut messages=Vec::new();let mut connected=true;
    for _ in 0..16{match s.output.try_recv(){Ok(v)=>messages.push(v),Err(mpsc::TryRecvError::Empty)=>break,Err(mpsc::TryRecvError::Disconnected)=>{connected=false;break;}}}
    let running=connected&&matches!(s.child.try_wait(),Ok(None));
    if !running{*hold=None;}
    Ok(Polled{messages,running})
}
#[tauri::command]
pub(crate) fn lsp_stop(lsp:tauri::State<'_,LspState>,session_id:u64)->Result<(),String>{
    let mut h=lsp.0.lock().map_err(crate::lock_error)?;if h.as_ref().is_some_and(|s|s.id==session_id){*h=None;}Ok(())
}
pub(crate) fn stop_all(lsp:&LspState){if let Ok(mut h)=lsp.0.lock(){*h=None;}}
#[cfg(test)]
mod tests{
    use super::*;
    #[test]fn framing_roundtrip_and_bounds(){let v=json!({"jsonrpc":"2.0","id":1,"result":"é"});let mut b=vec![];write_frame(&mut b,&v).unwrap();assert_eq!(read_frame(&mut &b[..]).unwrap(),Some(v));assert!(read_frame(&mut &b"Content-Length: 99999999\r\n\r\n"[..]).is_err());assert!(read_frame(&mut &b"Content-Length: 4\r\nContent-Length: 4\r\n\r\nnull"[..]).is_err());}
    #[test]fn uri_and_scope(){let root=file_uri("/mnt/c/My Project");assert_eq!(root,"file:///mnt/c/My%20Project");assert!(child_uri(&root,&format!("{root}/Sources/App.swift")));for tail in ["/../bad.swift","/%2e%2e/bad.swift","/secret.swift","/file.swift?bad","/file%5Cbad.swift"]{assert!(!child_uri(&root,&format!("{root}{tail}")));}assert!(!allowed_message(&root,&json!({"jsonrpc":"2.0","method":"workspace/executeCommand","params":{}})));}
}
