//! Local-only approved project history. Renderer can select an existing ID,
//! never supply an arbitrary filesystem path to the reopen command.
use serde::{Deserialize,Serialize};
use sha2::{Digest,Sha256};
use std::{fs,io::{Read,Write},path::{Path,PathBuf},sync::Mutex};
use tauri::{AppHandle,Manager};
const MAX_PROJECTS:usize=12;
const MAX_FILE:u64=128*1024;
static LOCK:Mutex<()>=Mutex::new(());
#[derive(Clone,Serialize,Deserialize)]
#[serde(deny_unknown_fields)]
struct Entry{id:String,path:String,canonical:String}
#[derive(Default,Serialize,Deserialize)]
#[serde(deny_unknown_fields)]
struct History{entries:Vec<Entry>,last:Option<String>}
#[derive(Serialize)]
pub(crate) struct RecentItem{id:String,path:String,label:String}
#[derive(Serialize)]
pub(crate) struct RecentList{entries:Vec<RecentItem>,last:Option<String>}
fn file(app:&AppHandle)->Result<PathBuf,String>{Ok(app.path().app_local_data_dir().map_err(|_|"Local project history is unavailable.")?.join("recent-projects-v1.json"))}
fn id(canonical:&str)->String{format!("{:x}",Sha256::digest(canonical.as_bytes()))}
fn valid_path(path:&str)->bool{
    !path.is_empty()&&path.len()<=4096&&!path.chars().any(|c|c.is_control())&&
    if cfg!(windows){crate::xtool::wsl_target(path).is_ok()}else{Path::new(path).is_absolute()}
}
fn validate(h:&History)->bool{
    h.entries.len()<=MAX_PROJECTS&&h.entries.iter().all(|e|valid_path(&e.path)&&valid_path(&e.canonical)&&e.id==id(&e.canonical))&&
    h.entries.iter().enumerate().all(|(i,e)|!h.entries[..i].iter().any(|p|p.id==e.id))&&
    h.last.as_ref().map_or(true,|last|h.entries.iter().any(|e|&e.id==last))
}
fn read(path:&Path)->Result<History,String>{
    let f=match fs::File::open(path){Ok(f)=>f,Err(e) if e.kind()==std::io::ErrorKind::NotFound=>return Ok(History::default()),Err(_)=>return Err("Could not read local project history.".into())};
    let mut bytes=Vec::new();f.take(MAX_FILE+1).read_to_end(&mut bytes).map_err(|_|"Could not read local project history.")?;
    if bytes.len() as u64>MAX_FILE{return Err("Project history is too large; clear it from the File menu.".into());}
    let h:History=serde_json::from_slice(&bytes).map_err(|_|"Project history is invalid; clear it from the File menu.")?;
    if !validate(&h){return Err("Project history is invalid; clear it from the File menu.".into());}
    Ok(h)
}
fn write(path:&Path,h:&History)->Result<(),String>{
    let parent=path.parent().ok_or("Project history location is unavailable.")?;
    fs::create_dir_all(parent).map_err(|_|"Could not create the local project history directory.")?;
    let mut temp=tempfile::NamedTempFile::new_in(parent).map_err(|_|"Could not create project history file.")?;
    let bytes=serde_json::to_vec(h).map_err(|_|"Could not serialize project history.")?;
    if bytes.len() as u64>MAX_FILE{return Err("Project history exceeds its size limit.".into());}
    temp.write_all(&bytes).and_then(|_|temp.as_file().sync_all()).map_err(|_|"Could not save project history.")?;
    temp.persist(path).map_err(|_|"Could not replace project history file.")?;
    Ok(())
}
fn remember(h:&mut History,path:&str,canonical:&str)->String{
    let key=id(canonical);
    h.entries.retain(|e|e.id!=key&&e.path!=path);
    h.entries.insert(0,Entry{id:key.clone(),path:path.into(),canonical:canonical.into()});
    h.entries.truncate(MAX_PROJECTS);h.last=Some(key.clone());key
}
pub(crate) fn record(app:&AppHandle,path:&Path,canonical:&Path)->Result<String,String>{
    let path=path.to_str().ok_or("Unsupported project history path.")?;
    let canonical=canonical.to_str().ok_or("Unsupported project history path.")?;
    if !valid_path(path)||!valid_path(canonical){return Err("Only local drive and WSL projects are remembered.".into());}
    let _guard=LOCK.lock().map_err(crate::lock_error)?;
    let f=file(app)?;let mut h=read(&f)?;let key=remember(&mut h,path,canonical);write(&f,&h)?;Ok(key)
}
pub(crate) fn lookup(app:&AppHandle,key:&str)->Result<(PathBuf,PathBuf),String>{
    let _guard=LOCK.lock().map_err(crate::lock_error)?;
    let h=read(&file(app)?)?;
    let e=h.entries.iter().find(|e|e.id==key).ok_or("This recent project is no longer remembered. Choose the folder again.")?;
    let path=PathBuf::from(&e.path);
    let canonical=crate::workspace::canonical_root(&path).map_err(|_|"The recent project moved or is unavailable. Use Open folder to find it again.")?;
    if canonical!=PathBuf::from(&e.canonical){return Err("The recent project now resolves to a different folder. Select it again to approve the new location.".into());}
    Ok((path,canonical))
}
#[tauri::command]
pub(crate) fn recent_projects(app:AppHandle)->Result<RecentList,String>{
    let _guard=LOCK.lock().map_err(crate::lock_error)?;let h=read(&file(&app)?)?;
    Ok(RecentList{last:h.last,entries:h.entries.into_iter().map(|e|RecentItem{
        label:Path::new(&e.path).file_name().and_then(|v|v.to_str()).unwrap_or("Project").into(),id:e.id,path:e.path}).collect()})
}
#[tauri::command]
pub(crate) fn forget_recent(app:AppHandle,id:String)->Result<(),String>{
    let _guard=LOCK.lock().map_err(crate::lock_error)?;let f=file(&app)?;let mut h=read(&f)?;
    h.entries.retain(|e|e.id!=id);if h.last.as_ref()==Some(&id){h.last=None;}write(&f,&h)
}
#[tauri::command]
pub(crate) fn clear_recents(app:AppHandle)->Result<(),String>{
    let _guard=LOCK.lock().map_err(crate::lock_error)?;write(&file(&app)?,&History::default())
}
pub(crate) fn clear_last(app:&AppHandle)->Result<(),String>{
    let _guard=LOCK.lock().map_err(crate::lock_error)?;let f=file(app)?;let mut h=read(&f)?;h.last=None;write(&f,&h)
}
#[cfg(test)]mod tests{
    use super::*;
    #[test]fn history_deduplicates_caps_and_roundtrips(){
        let dir=tempfile::tempdir().unwrap();let f=dir.path().join("history.json");let mut h=History::default();
        for n in 0..15{let p=if cfg!(windows){format!("C:/project{n}")}else{format!("/project{n}")};remember(&mut h,&p,&p);}
        assert_eq!(h.entries.len(),12);let previous=h.entries[5].clone();remember(&mut h,&previous.path,&previous.canonical);
        assert_eq!(h.entries[0].id,previous.id);assert_eq!(h.entries.len(),12);write(&f,&h).unwrap();let loaded=read(&f).unwrap();
        assert_eq!(loaded.last,h.last);assert!(validate(&loaded));
        write(&f,&History::default()).unwrap();assert!(read(&f).unwrap().entries.is_empty());
        fs::write(&f,b"invalid").unwrap();assert!(read(&f).is_err());
    }
}
