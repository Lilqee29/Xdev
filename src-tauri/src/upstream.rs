//! Read-only xtool update metadata. No binaries, scripts, authentication, or arbitrary URLs.
use serde::{Deserialize, Serialize};
use semver::Version;
use std::{io::Read, path::Path, process::{Command, Stdio}, sync::mpsc, thread, time::{Duration, Instant}};
use tauri::State;

// A release list includes beta releases; GitHub's `/latest` excludes prereleases.
// Limit the list and body size, disable redirects, and never authenticate.
const RELEASE_API: &str = "https://api.github.com/repos/xtool-org/xtool/releases?per_page=20";
const MAX_RESPONSE: u64 = 1_048_576;
const VERSION_TIMEOUT: Duration = Duration::from_secs(8);

#[derive(Deserialize)]
struct Release {
    tag_name: String,
    prerelease: bool,
    draft: bool,
}

#[derive(Serialize)]
pub(crate) struct UpstreamStatus {
    installed: Option<String>,
    stable: Option<String>,
    prerelease: Option<String>,
    state: &'static str,
    message: &'static str,
}

fn version_token(raw: &str) -> Option<Version> {
    if raw.len() > 80 { return None; }
    Version::parse(raw.strip_prefix('v').unwrap_or(raw)).ok()
}

fn installed_version(raw: &[u8]) -> Option<Version> {
    if raw.len() > 100 { return None; }
    // Only the expected output from the upstream command is accepted. Do not expose
    // raw stdout, stderr, paths, or any unrelated data to the UI or logs.
    let text = std::str::from_utf8(raw).ok()?.trim();
    version_token(text.strip_prefix("xtool ")?)
}

fn newer(a: &Version, b: &Version) -> bool {
    a.cmp_precedence(b).is_gt()
}

fn release_versions(bytes: &[u8]) -> Result<(Option<Version>, Option<Version>), String> {
    if bytes.len() as u64 > MAX_RESPONSE { return Err("GitHub release response was too large.".into()); }
    let releases: Vec<Release> = serde_json::from_slice(bytes).map_err(|_| "GitHub returned an unexpected release response.")?;
    if releases.len() > 20 { return Err("GitHub returned an unexpected release list.".into()); }
    let (mut stable, mut beta): (Option<Version>, Option<Version>) = (None, None);
    for release in releases {
        if release.draft { continue; }
        let Some(version) = version_token(&release.tag_name) else { continue; };
        let is_beta = release.prerelease || !version.pre.is_empty();
        let slot = if is_beta { &mut beta } else { &mut stable };
        if slot.as_ref().map_or(true, |previous| newer(&version, previous)) { *slot = Some(version); }
    }
    Ok((stable, beta))
}

fn compare(installed: Option<Version>, stable: Option<Version>, prerelease: Option<Version>) -> UpstreamStatus {
    let (state, message) = if let Some(local) = &installed {
        let target = if local.pre.is_empty() {
            // Stable installations never receive a beta as the recommended update.
            stable.as_ref()
        } else {
            match (stable.as_ref(), prerelease.as_ref()) {
                (Some(a), Some(b)) => Some(if newer(a, b) { a } else { b }),
                (Some(a), None) => Some(a),
                (None, Some(b)) => Some(b),
                (None, None) => None,
            }
        };
        match target {
            Some(remote) if newer(remote, local) => ("available", "A newer compatible-channel release was found. Review the upstream release notes before manually updating."),
            Some(remote) if newer(local, remote) => ("ahead", "Installed version is newer than the comparable releases in the latest list."),
            Some(_) => ("current", "Installed version matches the comparable release in the latest list."),
            None => ("unknown", "No comparable release was found in the latest list. Check the upstream releases page."),
        }
    } else { ("unknown", "Installed version unavailable. Confirm xtool is installed in your selected WSL distribution or local environment.") };
    UpstreamStatus { installed: installed.map(|v| v.to_string()), stable: stable.map(|v| v.to_string()),
        prerelease: prerelease.map(|v| v.to_string()), state, message }
}

fn local_version(project: Option<&Path>) -> Option<Version> {
    let mut command = if cfg!(windows) {
        let mut command = Command::new("wsl.exe");
        let target=project.and_then(Path::to_str).and_then(|p|crate::xtool::wsl_target(p).ok());
        let distro=target.as_ref().and_then(|t|t.distribution.as_deref());
        if let Some(distro)=distro{command.args(["--distribution",distro]);}
        let program=crate::xtool::resolve_xtool(distro);
        command.args(["--exec", &program, "--version"]);
        command
    } else if cfg!(target_os = "linux") {
        let mut command = Command::new("xtool");
        command.arg("--version");
        command
    } else { return None; };
    command.stdin(Stdio::null()).stderr(Stdio::null()).stdout(Stdio::piped());
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        command.creation_flags(0x08000000); // CREATE_NO_WINDOW
    }
    let mut child = command.spawn().ok()?;
    let Some(stdout) = child.stdout.take() else { let _ = child.kill(); let _ = child.wait(); return None; };
    let (sender, receiver) = mpsc::sync_channel(1);
    // Read a strictly bounded amount in another thread so a slow WSL startup or
    // blocked stdout cannot stall the command indefinitely.
    thread::spawn(move || {
        let mut bytes = Vec::new();
        let result = stdout.take(101).read_to_end(&mut bytes).ok().and_then(|_| installed_version(&bytes));
        let _ = sender.send(result);
    });
    let start = Instant::now();
    loop {
        match child.try_wait() {
            Ok(Some(exit)) if exit.success() => return receiver.recv_timeout(Duration::from_secs(1)).ok().flatten(),
            Ok(Some(_)) => return None,
            Err(_) => { let _ = child.kill(); let _ = child.wait(); return None; }
            Ok(None) if start.elapsed() >= VERSION_TIMEOUT => { let _ = child.kill(); let _ = child.wait(); return None; }
            Ok(None) => thread::sleep(Duration::from_millis(100)),
        }
    }
}

fn fetch_releases() -> Result<(Option<Version>, Option<Version>), String> {
    let client = reqwest::blocking::Client::builder()
        .https_only(true)
        .no_proxy()
        .redirect(reqwest::redirect::Policy::none())
        .connect_timeout(Duration::from_secs(5))
        .timeout(Duration::from_secs(12))
        .build().map_err(|_| "Could not initialize the HTTPS release check.")?;
    let response = client.get(RELEASE_API)
        .header("User-Agent", "XDev-release-check")
        .header("Accept", "application/vnd.github+json")
        .header("X-GitHub-Api-Version", "2022-11-28")
        .send().map_err(|_| "Could not reach GitHub. Check your internet connection and retry.")?;
    if response.status().as_u16() == 403 || response.status().as_u16() == 429 {
        return Err("GitHub denied or rate-limited the check. Wait and try again later.".into());
    }
    if !response.status().is_success() { return Err("GitHub release metadata is currently unavailable. Try again later.".into()); }
    if response.content_length().is_some_and(|len| len > MAX_RESPONSE) { return Err("GitHub release response was too large.".into()); }
    let mut bytes = Vec::new();
    response.take(MAX_RESPONSE + 1).read_to_end(&mut bytes).map_err(|_| "Could not read the GitHub release response.")?;
    release_versions(&bytes)
}

#[tauri::command]
pub(crate) async fn check_xtool_updates(state: State<'_, crate::SharedState>) -> Result<UpstreamStatus, String> {
    let path = state.0.lock().map_err(crate::lock_error)?.launch_path.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let (stable, prerelease) = fetch_releases()?;
        let installed = local_version(path.as_deref());
        Ok(compare(installed, stable, prerelease))
    }).await.map_err(|_| "The release check did not complete.".to_owned())?
}

#[cfg(test)]
mod tests {
    use super::*;
    fn v(s: &str) -> Version { Version::parse(s).unwrap() }
    #[test]
    fn accepts_only_expected_version_output() {
        assert_eq!(installed_version(b"xtool 2.0.0-beta.4\n"), Some(v("2.0.0-beta.4")));
        assert_eq!(installed_version(b"xtool v1.2.3\r\n"), Some(v("1.2.3")));
        for input in [b"xtool 1.2.3 extra".as_slice(), b"1.2.3", b"anything else\nxtool 1.2.3", b"xtool invalid", &[0xff]] {
            assert!(installed_version(input).is_none());
        }
        assert!(installed_version(&vec![b'a'; 101]).is_none());
    }
    #[test]
    fn releases_are_channel_separated_and_bounded() {
        let json = br#"[
            {"tag_name":"v2.0.0-beta.10","prerelease":true,"draft":false},
            {"tag_name":"2.0.0-beta.4","prerelease":false,"draft":false},
            {"tag_name":"1.10.0","prerelease":false,"draft":false},
            {"tag_name":"1.9.0","prerelease":false,"draft":false},
            {"tag_name":"v999.0.0","prerelease":false,"draft":true},
            {"tag_name":"not a version","prerelease":false,"draft":false}
        ]"#;
        assert_eq!(release_versions(json).unwrap(), (Some(v("1.10.0")), Some(v("2.0.0-beta.10"))));
        assert!(release_versions(b"invalid").is_err());
        assert!(release_versions(&vec![b'a'; MAX_RESPONSE as usize + 1]).is_err());
    }
    #[test]
    fn stable_update_never_recommends_prerelease() {
        assert_eq!(compare(Some(v("1.10.0")), Some(v("1.10.0")), Some(v("2.0.0-beta.4"))).state, "current");
        assert_eq!(compare(Some(v("1.10.0")), None, Some(v("2.0.0-beta.4"))).state, "unknown");
        assert_eq!(compare(Some(v("1.9.0")), Some(v("1.10.0")), Some(v("2.0.0-beta.4"))).state, "available");
    }
    #[test]
    fn prerelease_update_can_recommend_new_beta_or_newer_stable() {
        assert_eq!(compare(Some(v("2.0.0-beta.4")), Some(v("1.10.0")), Some(v("2.0.0-beta.10"))).state, "available");
        assert_eq!(compare(Some(v("2.0.0-beta.4")), Some(v("2.0.0")), Some(v("2.0.0-beta.4"))).state, "available");
        assert_eq!(compare(Some(v("2.0.0-beta.4")), Some(v("1.10.0")), Some(v("2.0.0-beta.2"))).state, "ahead");
        assert_eq!(compare(None, Some(v("1.10.0")), None).state, "unknown");
        assert_eq!(compare(Some(v("1.10.0+build.2")), Some(v("1.10.0+build.1")), None).state, "current");
    }
}
