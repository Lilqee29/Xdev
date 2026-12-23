//! Single explicitly approved image of the currently selected wireless phone.
//! No background capture, account data, screenshot history or raw process logs.
use std::{fs,io::Read,time::Duration};
use tauri::{ipc::Response,State};
use crate::{SharedState,wireless::{self,WirelessState,Target},lock_error};
const MAX_PNG:usize=16*1024*1024;
fn valid_png(data:&[u8])->bool{
    if data.len()<45||data.len()>MAX_PNG||!data.starts_with(b"\x89PNG\r\n\x1a\n")||data[8..16]!=*b"\x00\x00\x00\rIHDR"{return false;}
    let w=u32::from_be_bytes(data[16..20].try_into().unwrap());
    let h=u32::from_be_bytes(data[20..24].try_into().unwrap());
    w>0&&h>0&&w<=8192&&h<=8192&&u64::from(w)*u64::from(h)<=20_000_000&&data.ends_with(b"\x00\x00\x00\x00IEND\xaeB\x60\x82")
}
fn capture(target:&Target)->Result<Vec<u8>,String>{
    // The existing CLI requires a filename; create a private temporary directory,
    // never accept renderer paths and never keep images in project/app history.
    let dir=tempfile::tempdir().map_err(|_|"Could not create temporary screenshot storage.")?;
    let path=dir.path().join("screen.png");
    let command=target.screenshot(&path)?;
    if crate::device_lab::capture(command,Duration::from_secs(30),32*1024).is_none(){
        return Err("Screenshot failed or timed out. Unlock the iPhone, verify Developer Mode and reconnect. Screen capture may require a compatible developer image.".into());
    }
    let file=fs::File::open(&path).map_err(|_|"Device tools did not produce a screenshot.")?;
    let mut bytes=Vec::new();
    file.take((MAX_PNG+1) as u64).read_to_end(&mut bytes).map_err(|_|"Could not read the temporary screenshot.")?;
    if !valid_png(&bytes){return Err("Device screenshot is not a supported bounded PNG.".into());}
    Ok(bytes)
}
#[tauri::command]
pub(crate) async fn capture_device_screen(state:State<'_,SharedState>,wireless:State<'_,WirelessState>,confirmed:bool)->Result<Response,String>{
    if !confirmed{return Err("Explicit screenshot approval is required.".into());}
    if !cfg!(windows){return Err("Wireless screenshot capture requires the Windows desktop.".into());}
    let target={
        let mut session=state.0.lock().map_err(lock_error)?;
        if session.active(){return Err("Finish the current operation before taking a screenshot.".into());}
        let target=wireless::connected_target(&wireless)?;
        session.capturing=true;target
    };
    let selected=target.clone();
    let result=tauri::async_runtime::spawn_blocking(move||capture(&selected)).await;
    let mut session=state.0.lock().map_err(lock_error)?;
    session.capturing=false;
    if wireless::connected_target(&wireless).ok().as_ref()!=Some(&target){return Err("Connection changed while capturing. Reconnect and capture again.".into());}
    let bytes=result.map_err(|_|"Screenshot worker could not complete.")??;
    Ok(Response::new(bytes))
}
#[cfg(test)]
mod tests{
    use super::*;
    fn header(w:u32,h:u32)->Vec<u8>{
        let mut d=b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR".to_vec();
        d.extend(w.to_be_bytes());d.extend(h.to_be_bytes());d.extend([0;9]);
        d.extend(b"\x00\x00\x00\x00IEND\xaeB\x60\x82");d
    }
    #[test]fn bounds_png_header_and_dimensions(){
        assert!(valid_png(&header(1170,2532)));assert!(!valid_png(&header(0,100)));
        assert!(!valid_png(&header(8192,8192)));assert!(!valid_png(b"<svg></svg>"));
        let mut truncated=header(100,100);truncated.pop();assert!(!valid_png(&truncated));
    }
}
