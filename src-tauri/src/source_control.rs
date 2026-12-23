//! User-initiated, root-scoped Git operations. No arbitrary commands or credential IPC.
use serde::Serialize;
use std::{path::{Path,PathBuf},process::Command,time::Duration};
use crate::{SharedState,lock_error};

#[derive(Serialize,Debug)]
#[serde(rename_all="camelCase")]
pub(crate) struct Change { path:String,index:String,worktree:String }
#[derive(Serialize)]
#[serde(rename_all="camelCase")]
pub(crate) struct GitStatus {
    installed:bool, repository:bool, branch:Option<String>, remote:Option<String>,
    remote_configured:bool, changes:Vec<Change>, blocked:usize, blocked_staged:bool,
    message:String,
}
fn command(root:&Path,args:&[&str],seconds:u64)->Option<String>{
    let mut c=Command::new("git");
    // Prevent inherited repository overrides and suppress credential/trace output.
    for (key,_) in std::env::vars_os(){if key.to_string_lossy().starts_with("GIT_"){c.env_remove(key);}}
    c.current_dir(root).env("GIT_TERMINAL_PROMPT","0").env("GCM_INTERACTIVE","Never")
        .args(["--literal-pathspecs","-c","core.fsmonitor=false","-c","color.ui=false"]).args(args);
    crate::device_lab::capture(c,Duration::from_secs(seconds),256*1024)
}
fn plain(p:&Path,dir:bool)->bool{
    let Ok(m)=std::fs::symlink_metadata(p) else{return false};
    if m.file_type().is_symlink()||(if dir{!m.is_dir()}else{!m.is_file()}){return false}
    #[cfg(windows)] {use std::os::windows::fs::MetadataExt;if m.file_attributes()&0x400!=0{return false;}}
    true
}
fn github_url(url:&str)->bool{
    let Some(rest)=url.strip_prefix("https://github.com/")else{return false;};
    let Some((owner,repo))=rest.split_once('/')else{return false;};
    let repo=repo.strip_suffix(".git").unwrap_or(repo);
    !owner.is_empty()&&owner.len()<=39&&owner.bytes().all(|b|b.is_ascii_alphanumeric()||b==b'-')&&!repo.is_empty()&&repo.len()<=100&&repo!="."&&repo!=".."&&repo.bytes().all(|b|b.is_ascii_alphanumeric()||matches!(b,b'-'|b'_'|b'.'))
}
fn supported_path(root:&Path,path:&str)->bool{
    if path.len()>500||path.chars().any(|c|c.is_control())||path.contains(['\\',':']){return false;}
    if path==".gitignore"{return plain(&root.join(path),false)||std::fs::symlink_metadata(root.join(path)).is_err_and(|e|e.kind()==std::io::ErrorKind::NotFound);}
    let parts:Vec<_>=path.split('/').collect();
    if parts.len()>25||!parts.iter().all(|p|crate::workspace::safe_component(p))||!parts.last().is_some_and(|p|crate::workspace::editable(p)){return false;}
    let mut cur=root.to_path_buf();
    for (i,p) in parts.iter().enumerate(){cur.push(p);if std::fs::symlink_metadata(&cur).is_ok()&&!plain(&cur,i+1<parts.len()){return false;}}
    // Missing files can be staged as deletions; existing entries use normal workspace confinement.
    std::fs::symlink_metadata(&cur).is_err_and(|e|e.kind()==std::io::ErrorKind::NotFound)||crate::workspace::confined_file(root,path).is_ok()
}
fn parse_changes(root:&Path,raw:&str)->(Vec<Change>,usize,bool){
    let mut changes=Vec::new();let mut blocked=0;let mut blocked_staged=false;
    for row in raw.split('\0').filter(|s|!s.is_empty()){
        let b=row.as_bytes();
        if b.len()<4||b[2]!=b' '||!b[0].is_ascii()||!b[1].is_ascii(){blocked+=1;blocked_staged=true;continue;}
        let path=&row[3..];
        if changes.len()>=500||!supported_path(root,path){blocked+=1;if !matches!(b[0],b' '|b'?'){blocked_staged=true;}continue;}
        changes.push(Change{path:path.into(),index:(b[0] as char).to_string(),worktree:(b[1] as char).to_string()});
    }
    (changes,blocked,blocked_staged)
}
fn status(root:&Path)->Result<GitStatus,String>{
    let mut s=GitStatus{installed:false,repository:false,branch:None,remote:None,remote_configured:false,changes:vec![],blocked:0,blocked_staged:false,message:"Install Git for Windows and restart XDev.".into()};
    if command(root,&["--version"],5).is_none(){return Ok(s);}
    s.installed=true;s.message="No Git repository at the selected project root.".into();
    if !plain(&root.join(".git"),true){
        if root.join(".git").exists(){s.message="Linked worktrees or redirected Git metadata are not supported here.".into();}
        return Ok(s);
    }
    let top=command(root,&["rev-parse","--show-toplevel"],5).ok_or("Could not verify Git repository root. Check ownership and Git configuration.")?;
    if crate::workspace::canonical_root(Path::new(top.trim()))?.as_path()!=root{return Err("Select the repository root itself.".into());}
    s.repository=true;s.message="Repository inspected. Only supported project files are listed.".into();
    s.branch=command(root,&["symbolic-ref","--quiet","--short","HEAD"],5).map(|v|v.trim().to_owned()).filter(|v|!v.is_empty()&&v.len()<=200&&!v.chars().any(|c|c.is_control()));
    let remotes=command(root,&["remote"],5).ok_or("Could not inspect configured remotes.")?;
    s.remote_configured=remotes.lines().any(|v|v=="origin");
    if s.remote_configured{
        // Never return arbitrary or credential-bearing URLs to the renderer.
        let fetch=command(root,&["remote","get-url","--all","origin"],5);
        let push=command(root,&["remote","get-url","--push","--all","origin"],5);
        if let (Some(f),Some(p))=(fetch,push){if f.trim()==p.trim()&&github_url(p.trim()){s.remote=Some(p.trim().into());}}
    }
    let raw=command(root,&["status","--porcelain=v1","-z","--untracked-files=all","--no-renames"],10).ok_or("Git status failed or exceeded its output limit. Use the terminal for detailed inspection.")?;
    (s.changes,s.blocked,s.blocked_staged)=parse_changes(root,&raw);
    Ok(s)
}
struct Lease(SharedState);
impl Drop for Lease{fn drop(&mut self){if let Ok(mut s)=self.0.0.lock(){s.git_active=false;}}}
fn acquire(shared:&SharedState,write:bool)->Result<(Lease,PathBuf),String>{
    let mut s=shared.0.lock().map_err(lock_error)?;
    if s.active(){return Err("Finish the active build or Git operation first.".into());}
    if write&&s.dirty{return Err("Save all open files before changing Git state.".into());}
    let root=s.root.clone().ok_or("Open a project folder first.")?;
    let launch=s.launch_path.as_ref().ok_or("Open a project folder first.")?;
    if crate::workspace::canonical_root(launch)?!=root{return Err("Reopen the project folder.".into());}
    #[cfg(windows)] {if crate::xtool::wsl_target(&launch.to_string_lossy())?.distribution.is_some(){return Err("Use a Windows drive project for this Git panel; WSL-only repositories can use the WSL terminal.".into());}}
    s.git_active=true;Ok((Lease(shared.clone()),root))
}
#[tauri::command]
pub(crate) async fn git_status(state:tauri::State<'_,SharedState>,confirmed:bool)->Result<GitStatus,String>{
    if !confirmed{return Err("Confirm repository trust before inspecting Git.".into());}
    let shared=state.inner().clone();
    tauri::async_runtime::spawn_blocking(move||{let (_lease,root)=acquire(&shared,false)?;status(&root)}).await.map_err(|_|"Git inspection failed.".to_owned())?
}
#[tauri::command]
pub(crate) async fn git_action(state:tauri::State<'_,SharedState>,action:String,value:String,confirmed:bool,expected_branch:Option<String>)->Result<GitStatus,String>{
    if !confirmed{return Err("Confirm you trust this repository and the requested operation.".into());}
    let shared=state.inner().clone();
    tauri::async_runtime::spawn_blocking(move||{
        let (_lease,root)=acquire(&shared,true)?;
        let before=status(&root)?;
        if action!="init"&&before.branch!=expected_branch{return Err("The branch changed. Refresh and review before retrying.".into());}
        if !before.installed{return Err("Install Git for Windows first.".into());}
        let result=match action.as_str(){
            "init" if !before.repository&&!root.join(".git").exists()&&std::fs::symlink_metadata(root.join(".git")).is_err()=>{
                if command(&root,&["rev-parse","--show-toplevel"],5).is_some(){return Err("This folder belongs to a parent repository. Open its root instead.".into());}
                command(&root,&["init","--initial-branch=main"],10)
            },
            "stage" if before.repository&&before.changes.iter().any(|c|c.path==value&&c.worktree!=" "&&c.worktree!="U")&&supported_path(&root,&value)=>command(&root,&["add","--",&value],15),
            "unstage" if before.repository&&before.changes.iter().any(|c|c.path==value&&c.index!=" "&&c.index!="?")=>{
                if command(&root,&["rev-parse","--verify","HEAD"],5).is_some(){command(&root,&["restore","--staged","--",&value],10)}
                else{command(&root,&["rm","--cached","--",&value],10)}
            },
            "commit" if before.repository&&!root.join(".git/MERGE_HEAD").exists()&&!root.join(".git/CHERRY_PICK_HEAD").exists()&&!before.blocked_staged&&before.branch.is_some()&&!value.trim().is_empty()&&value.len()<=200&&!value.chars().any(|c|c.is_control())&&before.changes.iter().any(|c|c.index!=" "&&c.index!="?")=>{
                // Honor repository hooks/signing settings; errors are intentionally redacted.
                command(&root,&["commit","-m",value.trim()],30)
            },
            "remote" if before.repository&&!before.remote_configured&&github_url(&value)=>command(&root,&["remote","add","origin",&value],10),
            "push" if before.repository&&before.remote.as_deref()==Some(value.as_str())&&before.branch.is_some()=>{
                // No force, no wildcard refspec, no implicit mirror. Existing credentials only.
                let branch=before.branch.as_deref().unwrap_or_default();
                if command(&root,&["check-ref-format","--branch",branch],5).is_none(){return Err("Invalid branch name.".into());}
                let reference=format!("HEAD:refs/heads/{branch}");
                command(&root,&["-c","remote.origin.mirror=false","-c","push.followTags=false","push","--porcelain","origin",&reference],60)
            },
            _=>return Err("Operation unavailable for this repository. Refresh status and check the selected files or remote.".into()),
        };
        if result.is_none(){return Err("Git operation failed or timed out. Check Git identity, credential manager, repository state and network in the terminal. Refresh before retrying; no raw credential output was retained.".into());}
        let mut after=status(&root)?;after.message=match action.as_str(){"push"=>"Git reported a successful push.","commit"=>"Local commit created.","stage"=>"File staged.","unstage"=>"File unstaged.","remote"=>"GitHub origin added.","init"=>"Repository initialized.",_=>"Git operation completed."}.into();Ok(after)
    }).await.map_err(|_|"Git operation failed.".to_owned())?
}
#[tauri::command]
pub(crate) async fn git_diff(state:tauri::State<'_,SharedState>,path:String,staged:bool,confirmed:bool)->Result<String,String>{
    if !confirmed{return Err("Confirm repository trust before reviewing Git changes.".into());}
    let shared=state.inner().clone();
    tauri::async_runtime::spawn_blocking(move||{
        let (_lease,root)=acquire(&shared,false)?;
        let current=status(&root)?;
        if !current.repository||!supported_path(&root,&path)||!current.changes.iter().any(|c|c.path==path){return Err("Refresh status and choose a supported changed file.".into());}
        let mut args=vec!["diff","--no-ext-diff","--no-textconv"];
        if staged{args.push("--cached");}
        args.extend(["--",&path]);
        command(&root,&args,10).ok_or("Diff unavailable or exceeds the preview limit.".into())
    }).await.map_err(|_|"Diff inspection failed.".to_owned())?
}
#[cfg(test)]
mod tests{
 use super::*;
 #[test]fn github_origin_is_strict(){assert!(github_url("https://github.com/example/demo.git"));for s in ["https://user:token@github.com/a/b","https://github.com/a/b?token=x","https://github.com/a/b/c","https://github.com/a/..","http://github.com/a/b","https://github.com.evil/a/b"]{assert!(!github_url(s));}}
 #[test]fn status_filters_unsupported_paths(){let t=tempfile::tempdir().unwrap();let root=crate::workspace::canonical_root(t.path()).unwrap();std::fs::write(root.join("Demo.swift"),"print(1)").unwrap();let (rows,blocked,staged)=parse_changes(&root," M Demo.swift\0?? .env\0A  secret.txt\0");assert_eq!(rows.len(),1);assert_eq!(blocked,2);assert!(staged);}
 #[test]fn local_git_workflow_without_network(){
   let t=tempfile::tempdir().unwrap();
   let root=crate::workspace::canonical_root(t.path()).unwrap();
   assert!(command(&root,&["init","--initial-branch=main"],10).is_some());
   std::fs::write(root.join("Demo.swift"),"print(1)\n").unwrap();
   let initial=status(&root).unwrap();assert!(initial.repository);assert_eq!(initial.branch.as_deref(),Some("main"));assert_eq!(initial.changes.len(),1);
   assert!(command(&root,&["add","--","Demo.swift"],10).is_some());
   assert!(command(&root,&["-c","user.name=XDev test","-c","user.email=test@example.invalid","-c","commit.gpgsign=false","commit","-m","Test local commit"],15).is_some());
   assert!(status(&root).unwrap().changes.is_empty());
 }

}
