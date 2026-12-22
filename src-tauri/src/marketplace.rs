//! Read-only Open VSX metadata search. No downloads, credentials, scripts or arbitrary URLs.
use serde::Serialize;
use std::{io::Read,time::Duration};
#[derive(Serialize)]
pub(crate) struct ExtensionListing { namespace:String,name:String,version:String,display_name:String,description:String }
fn valid_id(s:&str)->bool{!s.is_empty()&&s.len()<=100&&s.bytes().all(|b|b.is_ascii_alphanumeric()||matches!(b,b'-'|b'_'|b'.'))}
fn parse(raw:&[u8])->Result<Vec<ExtensionListing>,String>{
    let value:serde_json::Value=serde_json::from_slice(raw).map_err(|_|"Unexpected Open VSX response.")?;
    let entries=value.get("extensions").and_then(|v|v.as_array()).ok_or("Unexpected Open VSX extension list.")?;
    let field=|v:&serde_json::Value,key:&str,max:usize| v.get(key).and_then(|x|x.as_str()).unwrap_or_default().chars().filter(|c|!c.is_control()).take(max).collect::<String>();
    Ok(entries.iter().take(30).filter_map(|v|{
        let namespace=v.get("namespace").and_then(|x|x.as_str())?.to_owned();let name=v.get("name").and_then(|x|x.as_str())?.to_owned();
        if !valid_id(&namespace)||!valid_id(&name)||namespace=="."||namespace==".."||name=="."||name==".."{return None;}
        let display_name=field(v,"displayName",100);let version=field(v,"version",50);
        Some(ExtensionListing{namespace,name:name.clone(),version,display_name:if display_name.is_empty(){name}else{display_name},description:field(v,"description",350)})
    }).collect())
}
fn fetch(query:String)->Result<Vec<ExtensionListing>,String>{
    let query=query.trim();
    if query.is_empty()||query.chars().count()>80||query.chars().any(|c|c.is_control()){return Err("Use a search term of 1–80 characters.".into());}
    let mut url=reqwest::Url::parse("https://open-vsx.org/api/-/search").map_err(|_|"Invalid registry URL.")?;
    url.query_pairs_mut().append_pair("query",query).append_pair("size","30").append_pair("offset","0");
    let client=reqwest::blocking::Client::builder().timeout(Duration::from_secs(12)).redirect(reqwest::redirect::Policy::none()).build().map_err(|_|"Registry client unavailable.")?;
    let response=client.get(url).header("User-Agent","XDev-marketplace-preview").send().map_err(|_|"Could not reach Open VSX.")?;
    if !response.status().is_success(){return Err("Open VSX did not return a successful search response.".into());}
    let mut bytes=Vec::new();response.take(1024*1024+1).read_to_end(&mut bytes).map_err(|_|"Registry response could not be read.")?;
    if bytes.len()>1024*1024{return Err("Registry response exceeds 1 MiB.".into());}
    parse(&bytes)
}
#[tauri::command]
pub(crate) async fn marketplace_search(query:String)->Result<Vec<ExtensionListing>,String>{
    tauri::async_runtime::spawn_blocking(move||fetch(query)).await.map_err(|_|"Registry search failed.".to_owned())?
}
#[cfg(test)]mod tests{use super::*;#[test]fn validates_registry_identity(){let data=br#"{"extensions":[{"namespace":"example","name":"swift-snippets","displayName":"Swift Snippets","description":"Example","version":"1.0.0"},{"namespace":"../bad","name":"x"}]}"#;let results=parse(data).unwrap();assert_eq!(results.len(),1);assert_eq!(results[0].name,"swift-snippets");assert!(parse(b"{}").is_err());}}
