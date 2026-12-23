use std::{io::Read, path::Path, process::{Command, Stdio}, sync::mpsc, time::{Duration, Instant}, thread};

#[derive(Debug, PartialEq, Eq, Clone)]
pub struct WslTarget {
    pub distribution: Option<String>,
    pub directory: String,
}

// WSL accepts either an absolute Linux directory or an absolute Windows path in --cd.
// Convert the WSL UNC share to its distribution + Linux-side path; ordinary drive paths
// use WSL's own translation (including custom automount roots).
pub fn wsl_target(path: &str) -> Result<WslTarget, String> {
    if path.chars().any(|c| c.is_control()) { return Err("Unsupported project path.".into()); }
    let repaired = if let Some(p) = path.strip_prefix(r"\\?\UNC\") { format!(r"\\{p}") }
        else if let Some(p) = path.strip_prefix(r"\\?\") { p.into() } else { path.to_string() };
    let lower = repaired.to_ascii_lowercase();
    for prefix in [r"\\wsl.localhost\", r"\\wsl$\"] {
        if lower.starts_with(prefix) {
            let rest = &repaired[prefix.len()..];
            let mut pieces = rest.splitn(2, '\\');
            let distro = pieces.next().unwrap_or_default();
            if distro.is_empty() || distro.starts_with('-') || distro.contains(['/', ':']) {
                return Err("Unsupported WSL distribution name.".into());
            }
            let directory = format!("/{}", pieces.next().unwrap_or_default().replace('\\', "/"));
            return Ok(WslTarget { distribution: Some(distro.into()), directory });
        }
    }
    let bytes = repaired.as_bytes();
    if bytes.len() >= 3 && bytes[0].is_ascii_alphabetic() && bytes[1] == b':' && matches!(bytes[2], b'\\' | b'/') {
        return Ok(WslTarget { distribution: None, directory: repaired });
    }
    Err("Choose a Windows drive folder or a WSL project folder.".into())
}

fn no_console(command: &mut Command) {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        command.creation_flags(0x08000000); // CREATE_NO_WINDOW
    }
    #[cfg(not(windows))]
    let _ = command;
}

fn quiet(mut command: Command) -> Command {
    command.stdin(Stdio::null()).stdout(Stdio::null()).stderr(Stdio::null());
    no_console(&mut command);
    command
}

fn wsl_command(target: Option<&WslTarget>, program: &str, args: &[&str], in_directory: bool) -> Command {
    let mut command = Command::new("wsl.exe");
    if let Some(target) = target {
        if let Some(distro) = &target.distribution { command.args(["--distribution", distro]); }
        if in_directory { command.args(["--cd", &target.directory]); }
    }
    command.arg("--exec").arg(program).args(args);
    quiet(command)
}

// A fresh per-user install may not be on the inherited WSL PATH until login.
// Preserve a PATH installation first; otherwise use only the documented local bin.
fn local_xtool_path(home:&str)->Option<String>{
    let home=home.trim();
    if !home.starts_with('/')||home=="/"||home.len()>2048||home.chars().any(|c|c.is_control())||home.split('/').any(|p|matches!(p,"."|"..")){return None;}
    Some(format!("{}/.local/bin/xtool",home.trim_end_matches('/')))
}
pub(crate) fn resolve_xtool(distro:Option<&str>)->String{
    if !cfg!(windows){return "xtool".into();}
    let target=distro.map(|d|WslTarget{distribution:Some(d.into()),directory:String::new()});
    let direct=wsl_command(target.as_ref(),"which",&["xtool"],false);
    if crate::device_lab::capture(direct,Duration::from_secs(3),4096).is_some_and(|s|!s.trim().is_empty()){return "xtool".into();}
    let home=wsl_command(target.as_ref(),"printenv",&["HOME"],false);
    if let Some(path)=crate::device_lab::capture(home,Duration::from_secs(3),4096).and_then(|s|local_xtool_path(&s)){
        let test=wsl_command(target.as_ref(),"test",&["-x",&path],false);
        if probe(test,Duration::from_secs(3)){return path;}
    }
    "xtool".into()
}

pub fn deployment_command(project: &Path) -> Result<Command, String> { project_command(project,false) }
pub fn project_command(project: &Path, build_only:bool) -> Result<Command, String> {
    let args: &[&str]=if build_only {&["dev","build"]} else {&["dev"]};
    project_with_args(project, args)
}

// The owner-proven Wi-Fi path intentionally separates signing/packaging from
// native Windows deployment; xtool never has to reach USB for this operation.
pub fn signed_ipa_command(project: &Path) -> Result<Command, String> {
    project_with_args(project, &["dev","build","--sign","--ipa"])
}

pub(crate) fn registration_command(project: &Path) -> Result<Command,String> {
    project_with_args(project, &["ds", "devices"])
}

fn project_with_args(project: &Path, args: &[&str]) -> Result<Command, String> {
    if cfg!(windows) {
        let target = wsl_target(project.to_str().ok_or("Unsupported project path.")?)?;
        let program=resolve_xtool(target.distribution.as_deref());
        Ok(wsl_command(Some(&target), &program, args, true))
    } else if cfg!(target_os = "linux") {
        let mut command = Command::new("xtool");
        command.args(args).current_dir(project);
        Ok(quiet(command))
    } else {
        Err("This preview supports Windows with WSL and Linux.".into())
    }
}

pub fn tool_probe(project: Option<&Path>, program: &str, args: &[&str]) -> bool {
    let command = if cfg!(windows) {
        let target = project.and_then(Path::to_str).and_then(|p| wsl_target(p).ok());
        let resolved=if program=="swift"{crate::swift_tools::executable(target.as_ref().and_then(|t|t.distribution.as_deref()),program)}else if program=="xtool"{resolve_xtool(target.as_ref().and_then(|t|t.distribution.as_deref()))}else{program.to_owned()};
        wsl_command(target.as_ref(), &resolved, args, false)
    } else {
        let mut cmd = Command::new(program);
        cmd.args(args);
        quiet(cmd)
    };
    probe(command, Duration::from_secs(8))
}

// Only return a boolean for the documented darwin SDK identifier. Do not retain or log the SDK list.
fn contains_darwin_sdk(bytes: &[u8]) -> bool {
    bytes.len() <= 4096 && std::str::from_utf8(bytes).ok().is_some_and(|text| text.lines().any(|line| line.trim() == "darwin"))
}

pub fn ios_sdk_present(project: Option<&Path>) -> bool {
    let mut command = if cfg!(windows) {
        let target = project.and_then(Path::to_str).and_then(|p| wsl_target(p).ok());
        let swift=crate::swift_tools::executable(target.as_ref().and_then(|t|t.distribution.as_deref()),"swift");
        wsl_command(target.as_ref(), &swift, &["sdk", "list"], false)
    } else {
        let mut cmd = Command::new("swift");
        cmd.args(["sdk", "list"]);
        quiet(cmd)
    };
    command.stdout(Stdio::piped());
    let Ok(mut child) = command.spawn() else { return false; };
    let Some(stdout) = child.stdout.take() else { let _ = child.kill(); let _ = child.wait(); return false; };
    let (sender, receiver) = mpsc::sync_channel(1);
    thread::spawn(move || {
        let mut bytes = Vec::new();
        let matched = stdout.take(4097).read_to_end(&mut bytes).is_ok() && contains_darwin_sdk(&bytes);
        let _ = sender.send(matched);
    });
    let started = Instant::now();
    loop {
        match child.try_wait() {
            Ok(Some(exit)) => return exit.success() && receiver.recv_timeout(Duration::from_secs(1)).unwrap_or(false),
            Err(_) => { let _ = child.kill(); let _ = child.wait(); return false; }
            Ok(None) if started.elapsed() >= Duration::from_secs(8) => { let _ = child.kill(); let _ = child.wait(); return false; }
            Ok(None) => thread::sleep(Duration::from_millis(100)),
        }
    }
}

pub fn usbipd_probe() -> bool {
    let mut command = Command::new("usbipd.exe");
    command.arg("list");
    probe(quiet(command), Duration::from_secs(8))
}

pub fn wsl_probe() -> bool {
    let mut command = Command::new("wsl.exe");
    command.arg("--status");
    probe(quiet(command), Duration::from_secs(8))
}

pub fn probe(mut command: Command, timeout: Duration) -> bool {
    let Ok(mut child) = command.spawn() else { return false; };
    let start = Instant::now();
    loop {
        match child.try_wait() {
            Ok(Some(status)) => return status.success(),
            Err(_) => { let _ = child.kill(); let _ = child.wait(); return false; }
            Ok(None) if start.elapsed() >= timeout => { let _ = child.kill(); let _ = child.wait(); return false; }
            Ok(None) => thread::sleep(Duration::from_millis(100)),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn detects_only_documented_sdk_identifier() {
        assert!(contains_darwin_sdk(b"other-sdk\ndarwin\n"));
        assert!(!contains_darwin_sdk(b"not-darwin\n"));
        assert!(!contains_darwin_sdk(&vec![b'x';4097]));
    }
    #[test]
    fn windows_drive_and_wsl_unc_mapping() {
        assert_eq!(wsl_target(r"C:\My project").unwrap(), WslTarget { distribution: None, directory: r"C:\My project".into() });
        assert_eq!(wsl_target(r"\\wsl.localhost\Ubuntu\home\user\Hello").unwrap(), WslTarget { distribution: Some("Ubuntu".into()), directory: "/home/user/Hello".into() });
        assert_eq!(wsl_target(r"\\?\UNC\wsl$\Debian\home\app").unwrap(), WslTarget { distribution: Some("Debian".into()), directory: "/home/app".into() });
        assert!(wsl_target(r"\\server\share\Hello").is_err());
        assert!(wsl_target(r"relative\path").is_err());
        assert!(wsl_target(r"\\wsl$\--exec\home").is_err());
    }
    #[test]
    fn uses_argument_array_and_no_shell() {
        let target = wsl_target(r"C:\project & test").unwrap();
        let cmd = wsl_command(Some(&target), "xtool", &["dev"], true);
        let args: Vec<_> = cmd.get_args().map(|arg| arg.to_string_lossy().to_string()).collect();
        assert_eq!(args, ["--cd", r"C:\project & test", "--exec", "xtool", "dev"]);
    }
}

#[cfg(test)]
#[test] fn local_xtool_path_is_bounded_and_absolute(){assert_eq!(local_xtool_path("/home/dev\n").as_deref(),Some("/home/dev/.local/bin/xtool"));for bad in ["relative","/","/home/../root","/home/dev\nother"]{assert!(local_xtool_path(bad).is_none());}}
