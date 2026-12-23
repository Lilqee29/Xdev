//! Read-only developer-team device check. Raw device records remain native and ephemeral.
use serde::Serialize;
use std::time::Duration;

#[derive(Debug, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all="camelCase")]
pub(crate) struct RegistrationReport {
    state: &'static str,
    total: usize,
    eligible: usize,
    disabled: usize,
    other: usize,
    unknown: usize,
}
#[derive(Default)]
struct Record { platform: Option<bool>, class: Option<bool>, enabled: Option<bool> }
impl Record {
    fn add(self, report: &mut RegistrationReport) {
        report.total += 1;
        match (self.platform, self.class, self.enabled) {
            (Some(true), Some(true), Some(true)) => report.eligible += 1,
            (Some(true), Some(true), Some(false)) => report.disabled += 1,
            (Some(false), _, _) | (_, Some(false), _) => report.other += 1,
            _ => report.unknown += 1,
        }
    }
}
fn unavailable() -> RegistrationReport { RegistrationReport { state:"unavailable", ..Default::default() } }
// The output format is documented by upstream DSDevicesCommand.swift. Unknown output
// must not be interpreted as registration absence; no names, IDs or data values leave here.
fn parse(raw: &str) -> Option<RegistrationReport> {
    let mut report = RegistrationReport::default();
    let mut record: Option<Record> = None;
    for line in raw.lines() {
        let text = line.trim();
        if text.is_empty() { continue; }
        if let Some(value) = text.strip_prefix("- id: ") {
            if value.trim().is_empty() || report.total + (if record.is_some() { 1 } else { 0 }) >= 1000 { return None; }
            if let Some(old) = record.take() { old.add(&mut report); }
            record = Some(Record::default());
            continue;
        }
        if !line.starts_with("  ") { return None; }
        let current = record.as_mut()?;
        let (key, value) = text.split_once(": ")?;
        match key {
            "platform" => { if current.platform.is_some() { return None; } current.platform = Some(match value { "IOS" => true, "MAC_OS" | "MACOS" | "TV_OS" | "TVOS" | "WATCH_OS" | "WATCHOS" | "VISION_OS" | "VISIONOS" => false, _ => return None }); }
            "device class" => { if current.class.is_some() { return None; } current.class = Some(match value { "IPHONE" | "IPAD" | "IPOD" => true, "MAC" | "APPLE_TV" | "APPLE_WATCH" | "APPLE_VISION_PRO" => false, _ => return None }); }
            "status" => { if current.enabled.is_some() { return None; } current.enabled = match value { "ENABLED" => Some(true), "DISABLED" => Some(false), _ => return None }; }
            "name" | "udid" | "model" | "added date" => {},
            _ => return None,
        }
    }
    if let Some(last) = record { last.add(&mut report); }
    report.state = if report.total == 0 { "empty" } else if report.eligible > 0 { "eligible" } else if report.unknown > 0 { "inconclusive" } else { "noEligible" };
    Some(report)
}
struct Lease(crate::SharedState);
impl Drop for Lease { fn drop(&mut self) { if let Ok(mut session) = (self.0).0.lock() { session.registration_active = false; } } }
#[tauri::command]
pub(crate) async fn check_registration(state: tauri::State<'_,crate::SharedState>, confirmed: bool) -> Result<RegistrationReport,String> {
    if !confirmed { return Err("Confirm the read-only developer-team check first.".into()); }
    let shared = state.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        let (path, _lease) = {
            let mut session = shared.0.lock().map_err(crate::lock_error)?;
            if session.active() { return Err("Finish the active workspace operation first.".into()); }
            let root = session.root.as_deref().ok_or("Open an xtool project first.")?;
            let path = session.launch_path.clone().ok_or("Open an xtool project first.")?;
            if crate::workspace::canonical_root(&path)? != root || crate::workspace::confined_file(root,"Package.swift").is_err() || crate::workspace::confined_file(root,"xtool.yml").is_err() { return Err("Open a valid xtool project first.".into()); }
            session.registration_active = true;
            (path, Lease(shared.clone()))
        };
        let command = crate::xtool::registration_command(&path)?;
        // A nonzero exit, timeout, invalid UTF-8, overlarge or unrecognized output is unavailable, not empty.
        let report = crate::device_lab::capture(command, Duration::from_secs(30), 128*1024)
            .and_then(|raw| parse(&raw)).unwrap_or_else(unavailable);
        Ok(report)
    }).await.map_err(|_|"Developer-team check could not complete.".to_owned())?
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn distinguishes_empty_and_unknown() {
        assert_eq!(parse("\r\n  \n").unwrap().state,"empty");
        assert_eq!(parse("Error: HTTP 503"),None);
        assert_eq!(parse("Unexpected command output"),None);
        assert_eq!(parse("- id: fake\n  platform: IOS\n  device class: IPHONE\n").unwrap().state,"inconclusive");
        assert_eq!(unavailable().state,"unavailable");
    }
    #[test] fn counts_only_known_fields_and_never_serializes_identifiers() {
        let raw="- id: private-a\n  name: private-name\n  platform: IOS\n  udid: private-udid\n  device class: IPHONE\n  status: ENABLED\n  model: private-model\n  added date: private-date\n- id: private-b\n  platform: IOS\n  device class: IPAD\n  status: DISABLED\n- id: private-c\n  platform: MAC_OS\n  device class: MAC\n  status: ENABLED\n";
        let r=parse(raw).unwrap(); assert_eq!((r.state,r.total,r.eligible,r.disabled,r.other,r.unknown),("eligible",3,1,1,1,0));
        let json=serde_json::to_string(&r).unwrap(); assert!(!json.contains("private"));
        assert_eq!(parse("- id: fake\n  platform: IOS\n  device class: IPHONE\n  status: DISABLED\n").unwrap().state,"noEligible");
        assert!(parse("- id: fake\n  platform: IOS\n  platform: IOS").is_none());
        assert!(parse("- id: fake\n  platform: UNKNOWN").is_none());
        assert!(parse("- id: fake\n  status: UNKNOWN").is_none());
    }
}
