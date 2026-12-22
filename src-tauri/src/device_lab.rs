//! Bounded, read-only transport checks plus explicitly requested USBIPD attach/detach.
//! No drivers, service configuration, pairing records, or device identifiers are exposed.
use serde::Serialize;
use std::{io::Read, process::{Command, Stdio}, sync::mpsc, thread, time::{Duration, Instant}};

#[derive(Clone, Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all="camelCase")]
pub(crate) struct UsbDevice { bus_id: String, vid_pid: String, state: String }
#[derive(Serialize)]
#[serde(rename_all="camelCase")]
pub(crate) struct DeviceReport {
    supported: bool, usbipd_ready: bool, devices: Vec<UsbDevice>,
    windows_mux: String, windows_usb_count: Option<usize>,
    wsl_usb: String, wsl_mux: String, wsl_device_count: Option<usize>,
    detail: String,
}
#[derive(Serialize)]
pub(crate) struct UsbAction { ok: bool, message: String }

pub(crate) fn capture(mut cmd: Command, timeout: Duration, cap: usize) -> Option<String> {
    #[cfg(windows)] { use std::os::windows::process::CommandExt; cmd.creation_flags(0x08000000); }
    let mut child=cmd.stdin(Stdio::null()).stdout(Stdio::piped()).stderr(Stdio::null()).spawn().ok()?;
    let Some(out)=child.stdout.take() else { let _=child.kill(); let _=child.wait(); return None; };
    let (tx,rx)=mpsc::sync_channel(1);
    thread::spawn(move||{let mut b=Vec::new();let result=out.take(cap as u64+1).read_to_end(&mut b).ok().filter(|_|b.len()<=cap).and_then(|_|String::from_utf8(b).ok());let _=tx.send(result);});
    let start=Instant::now();
    loop { match child.try_wait() {
        Ok(Some(s)) if s.success() => return rx.recv_timeout(Duration::from_secs(1)).ok().flatten(),
        Ok(Some(_)) => return None,
        Ok(None) if start.elapsed()<timeout => thread::sleep(Duration::from_millis(75)),
        _ => {let _=child.kill();let _=child.wait();return None;}
    }}
}
fn command(program:&str,args:&[&str])->Option<String>{let mut c=Command::new(program);c.args(args);capture(c,Duration::from_secs(8),128*1024)}
fn valid_bus(s:&str)->bool { let Some((a,b))=s.split_once('-') else{return false}; !a.is_empty()&&!b.is_empty()&&a.len()<=4&&b.len()<=4&&a.bytes().chain(b.bytes()).all(|x|x.is_ascii_digit()) }
fn parse_usbipd(output:&str)->Vec<UsbDevice>{
    let mut devices=Vec::new();
    for line in output.lines(){
        let l=line.trim();
        if l.starts_with("Persisted:"){break;}
        let mut words=l.split_whitespace();
        let Some(bus)=words.next() else{continue};
        let Some(vp)=words.next() else{continue};
        if !valid_bus(bus)||vp.len()!=9||!vp.to_ascii_lowercase().starts_with("05ac:")||!vp[5..].bytes().all(|b|b.is_ascii_hexdigit()){continue;}
        let lower=l.to_ascii_lowercase();
        if !lower.contains("iphone")&&!lower.contains("apple mobile device"){continue;}
        let state=if lower.ends_with("not shared"){"Not shared"}else if lower.ends_with("attached"){"Attached"}else if lower.ends_with("shared")||lower.ends_with("shared (forced)"){"Shared"}else{continue};
        devices.push(UsbDevice{bus_id:bus.into(),vid_pid:vp.to_ascii_lowercase(),state:state.into()});
    }
    devices
}
fn mux_count(raw:&str)->Option<usize>{
    let v:serde_json::Value=serde_json::from_str(raw).ok()?;
    Some(v.as_array()?.iter().filter(|d| d.get("ConnectionType").and_then(|x|x.as_str())==Some("USB")&&d.get("ProductType").and_then(|x|x.as_str()).is_some_and(|p|p.starts_with("iPhone"))).count())
}
fn lsusb_has(raw:&str,vid_pid:&str)->bool{raw.lines().any(|l|l.split_whitespace().any(|w|w.eq_ignore_ascii_case(vid_pid)))}
fn read_report()->DeviceReport{
    if !cfg!(windows){return DeviceReport{supported:false,usbipd_ready:false,devices:vec![],windows_mux:"unsupported".into(),windows_usb_count:None,wsl_usb:"unsupported".into(),wsl_mux:"unsupported".into(),wsl_device_count:None,detail:"USB ownership controls require Windows with WSL.".into()};}
    let list=command("usbipd.exe",&["list"]);
    let devices=list.as_deref().map(parse_usbipd).unwrap_or_default();
    let attached=devices.iter().filter(|d|d.state=="Attached").collect::<Vec<_>>();
    let win=command("pymobiledevice3",&["usbmux","list"]).and_then(|v|mux_count(&v));
    let (usb,mux,linux_count)=if attached.is_empty(){("not attached".to_owned(),"not checked".to_owned(),None)}else{
        let ls=command("wsl.exe",&["--exec","lsusb"]);
        let usb=match ls {Some(v) if attached.iter().all(|d|lsusb_has(&v,&d.vid_pid))=>"detected",Some(_)=>"missing",None=>"probe failed"};
        let mux=if command("wsl.exe",&["--exec","pgrep","-x","usbmuxd"]).is_some(){"running"}else{"not detected"};
        // idevice_id is optional; only return a count, never raw UDIDs.
        let count=command("wsl.exe",&["--exec","idevice_id","-l"]).map(|v|v.lines().filter(|s|!s.trim().is_empty()).count());
        (usb.into(),mux.into(),count)
    };
    let detail=if list.is_none(){"USBIPD list failed. Check installation."}else if !attached.is_empty(){"USB attached to WSL. Windows USB mux may not see the same iPhone until detached. A successful attach does not prove pairing or deployment."}else if win==Some(0){"Windows mux returned no USB iPhone. Unlock and trust the phone, check Apple Devices, and verify USBIPD sharing is removed if necessary."}else{"No selected iPhone is attached to WSL. Windows and WSL checks are separate."};
    DeviceReport{supported:true,usbipd_ready:list.is_some(),devices,windows_mux:match win{Some(0)=>"empty",Some(_)=>"detected",None=>"probe unavailable"}.into(),windows_usb_count:win,wsl_usb:usb,wsl_mux:mux,wsl_device_count:linux_count,detail:detail.into()}
}
#[tauri::command]
pub(crate) async fn device_report()->Result<DeviceReport,String>{
    tauri::async_runtime::spawn_blocking(read_report).await.map_err(|_|"Device scan could not complete.".to_owned())
}
fn switch_usb(bus:&str,attach:bool)->UsbAction{
    let fail=|m:&str|UsbAction{ok:false,message:m.into()};
    if !cfg!(windows)||!valid_bus(bus){return fail("Choose a valid iPhone BUSID on Windows.");}
    let Some(list)=command("usbipd.exe",&["list"]) else{return fail("USBIPD list failed.");};
    let Some(device)=parse_usbipd(&list).into_iter().find(|d|d.bus_id==bus) else{return fail("The selected iPhone is no longer listed. Refresh first.");};
    if attach&&device.state=="Not shared"{return fail("The iPhone must be shared first. Use the displayed usbipd bind command in Administrator PowerShell once.");}
    if attach&&device.state=="Attached"||!attach&&device.state!="Attached"{return UsbAction{ok:true,message:"USB ownership already matches the request. Refresh connection health separately.".into()};}
    let mut c=Command::new("usbipd.exe");if attach{c.args(["attach","--wsl","--busid",bus]);}else{c.args(["detach","--busid",bus]);}
    if capture(c,Duration::from_secs(15),16384).is_none(){return fail("USB ownership command failed. Open the USBIPD terminal for local details; no driver changes were attempted.");}
    let Some(after)=command("usbipd.exe",&["list"]) else{return fail("Command returned successfully, but ownership could not be verified.");};
    let confirmed=parse_usbipd(&after).iter().any(|d|d.bus_id==bus&&(d.state=="Attached")==attach);
    UsbAction{ok:confirmed,message:if confirmed{"Ownership changed. Refresh mux/device health before running or capturing."}else{"Ownership was not confirmed. Reconnect and refresh; do not assume success."}.into()}
}
#[tauri::command]
pub(crate) async fn device_switch(state:tauri::State<'_,crate::SharedState>,bus_id:String,attach:bool)->Result<UsbAction,String>{
    let shared=state.inner().clone();
    tauri::async_runtime::spawn_blocking(move||{
        // Serialize ownership change against the desktop Run/Build job.
        let session=shared.0.lock().map_err(crate::lock_error)?;
        if session.job.is_some(){return Err("Stop the active desktop command before switching USB ownership.".to_owned());}
        Ok(switch_usb(&bus_id,attach))
    }).await.map_err(|_|"USB ownership operation failed.".to_owned())?
}
#[cfg(test)]mod tests{
    use super::*;
    #[test]fn parse_only_connected_phones(){
        let rows="Connected:\n1-7 05ac:12a8 Apple Mobile Device USB Composite Device Attached\n1-8 1234:1234 Keyboard Shared\n1-9 05ac:1111 iPhone Not shared\nPersisted:\n1-10 05ac:12a8 iPhone Shared";
        let d=parse_usbipd(rows);assert_eq!(d.len(),2);assert_eq!(d[0].state,"Attached");assert_eq!(d[1].state,"Not shared");assert!(!valid_bus("1-7 --force"));assert!(!valid_bus("-1"));
    }
    #[test]fn mux_count_is_not_driver_detection(){assert_eq!(mux_count(r#"[{"ConnectionType":"USB","ProductType":"iPhone14,5","Identifier":"private"},{"ConnectionType":"Network","ProductType":"iPhone14,5"}]"#),Some(1));assert_eq!(mux_count("[]"),Some(0));assert_eq!(mux_count("error"),None);assert!(lsusb_has("Bus 001 Device 002: ID 05ac:12a8 Apple", "05ac:12a8"));assert!(!lsusb_has("Bus 001 Device 002: ID 05ac:1111 Apple","05ac:12a8"));}
}
