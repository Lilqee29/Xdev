//! Noninteractive Swift resolution. Prefer the working PATH, then a single recognized
//! system Swiftly installation. No shell, installs, symlinks, or configuration writes.
use std::{process::Command,time::Duration,path::Path};
fn wsl(distro:Option<&str>,directory:Option<&str>,program:&str)->Command{
    let mut c=Command::new("wsl.exe");
    if let Some(d)=distro{c.args(["--distribution",d]);}
    if let Some(p)=directory{c.args(["--cd",p]);}
    c.args(["--exec",program]);
    #[cfg(windows)] {use std::os::windows::process::CommandExt;c.creation_flags(0x08000000);}
    c
}
fn valid_bin_dir(path:&str)->bool{
    let Some(version)=path.strip_prefix("/opt/swiftly/toolchains/").and_then(|p|p.strip_suffix("/usr/bin")) else{return false;};
    let mut parts=version.split('.');
    let digits=|s:&str|!s.is_empty()&&s.len()<=4&&s.bytes().all(|b|b.is_ascii_digit());
    parts.next().is_some_and(digits)&&parts.next().is_some_and(digits)&&parts.next().is_some_and(digits)&&parts.next().is_none()
}
fn unique_bin_dir(raw:&str)->Option<String>{
    let mut matches=raw.lines().map(str::trim).filter(|p|valid_bin_dir(p)).collect::<Vec<_>>();
    matches.sort_unstable();matches.dedup();if matches.len()==1{Some(matches[0].into())}else{None}
}
pub(crate) fn executable(distro:Option<&str>,program:&str)->String{
    if !cfg!(windows){return program.into();}
    let mut direct=wsl(distro,None,"swift");direct.arg("--version");
    if crate::device_lab::capture(direct,Duration::from_secs(5),4096).is_some(){return program.into();}
    // Find only the system installation layout recorded in live QA. Multiple versions
    // are intentionally not silently selected: configure the desired Swiftly default.
    let mut find=wsl(distro,None,"find");find.args(["/opt/swiftly/toolchains","-mindepth","3","-maxdepth","3","-type","d","-path","*/usr/bin"]);
    if let Some(bin)=crate::device_lab::capture(find,Duration::from_secs(5),8192).and_then(|s|unique_bin_dir(&s)){
        let swift=format!("{bin}/swift");let mut probe=wsl(distro,None,&swift);probe.arg("--version");
        if crate::device_lab::capture(probe,Duration::from_secs(5),4096).is_some(){return format!("{bin}/{program}");}
    }
    program.into()
}
pub(crate) fn command(distro:Option<&str>,directory:Option<&str>,program:&str)->Command{
    if cfg!(windows){let exe=executable(distro,program);wsl(distro,directory,&exe)}else{let mut c=Command::new(program);if let Some(p)=directory{c.current_dir(Path::new(p));}c}
}
#[cfg(test)]mod tests{use super::*;#[test]fn only_unambiguous_system_toolchain(){
    assert_eq!(unique_bin_dir("/opt/swiftly/toolchains/6.4.3/usr/bin\n"),Some("/opt/swiftly/toolchains/6.4.3/usr/bin".into()));
    assert_eq!(unique_bin_dir("/opt/swiftly/toolchains/6.4.3/usr/bin\n/opt/swiftly/toolchains/6.5.0/usr/bin"),None);
    assert!(!valid_bin_dir("/opt/swiftly/toolchains/../../tmp/usr/bin"));assert!(!valid_bin_dir("/opt/swiftly/toolchains/6.4;bad.3/usr/bin"));
}}
