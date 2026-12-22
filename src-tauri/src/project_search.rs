//! Bounded literal project search. Returns locations only, no source excerpts.
use serde::Serialize;
use std::path::Path;
#[derive(Serialize)]
pub(crate) struct Hit{path:String,line:usize,column:usize}
#[derive(Serialize)]
pub(crate) struct SearchResult{hits:Vec<Hit>,limited:bool}
fn search(root:&Path,query:&str)->Result<SearchResult,String>{
    if query.is_empty()||query.len()>256||query.contains(['\n','\r']){return Err("Use a single-line search of 1–256 bytes.".into());}
    let mut hits=Vec::new();let mut total=0usize;let mut files=0usize;let mut limited=false;
    for path in crate::workspace::list_files(root){
        // Search ordinary source and documentation, not config/plist files.
        if !["swift","js","ts","jsx","tsx","html","css","json","md","txt","rs","py","sh"].iter().any(|e|path.to_ascii_lowercase().ends_with(&format!(".{e}"))){continue;}
        if files>=300||total>=8*1024*1024||hits.len()>=200{limited=true;break;}
        let Ok(text)=crate::workspace::read_text(root,&path)else{continue;};files+=1;total+=text.len();
        if total>8*1024*1024{limited=true;break;}
        for (i,line) in text.lines().enumerate(){for (offset,_) in line.match_indices(query){
            if hits.len()>=200{limited=true;break;}
            hits.push(Hit{path:path.clone(),line:i+1,column:line[..offset].encode_utf16().count()+1});
        }if hits.len()>=200{break;}}
    }
    Ok(SearchResult{hits,limited})
}
#[tauri::command]
pub(crate) async fn search_project(state:tauri::State<'_,crate::SharedState>,query:String)->Result<SearchResult,String>{
    let (root,path)={let s=state.0.lock().map_err(crate::lock_error)?;(s.root.clone().ok_or("Open a project first.")?,s.launch_path.clone().ok_or("Open a project first.")?)};
    if crate::workspace::canonical_root(&path)?!=root{return Err("Reopen the project folder.".into());}
    tauri::async_runtime::spawn_blocking(move||search(&root,&query)).await.map_err(|_|"Project search failed.".to_owned())?
}
#[cfg(test)]mod tests{use super::*;#[test]fn bounded_literal_search(){let t=tempfile::tempdir().unwrap();let root=crate::workspace::canonical_root(t.path()).unwrap();std::fs::write(root.join("Demo.swift"),"🙂 test\nTest test").unwrap();std::fs::write(root.join("secret.json"),"test").unwrap();let r=search(&root,"test").unwrap();assert_eq!(r.hits.len(),2);assert_eq!(r.hits[0].column,4);assert_eq!(r.hits[1].line,2);assert!(search(&root,"").is_err());}}
