//! Create only new paths in explicitly selected directories. Never overwrite.
use std::{fs, path::{Path,PathBuf}};
pub(crate) fn valid_name(name:&str)->bool {
    !name.is_empty() && name.len()<=48 && name.as_bytes()[0].is_ascii_alphabetic()
        && name.bytes().all(|b|b.is_ascii_alphanumeric()||b==b'_')
        && !["CON","PRN","AUX","NUL","COM1","COM2","COM3","COM4","COM5","COM6","COM7","COM8","COM9","LPT1","LPT2","LPT3","LPT4","LPT5","LPT6","LPT7","LPT8","LPT9"].contains(&name.to_ascii_uppercase().as_str())
}
pub(crate) fn create(parent:&Path,name:&str)->Result<PathBuf,String>{
    if !valid_name(name){return Err("Use a project name beginning with a letter, followed by letters, numbers or underscores (max 48).".into());}
    let parent=crate::workspace::canonical_root(parent)?;
    let root=parent.join(name);
    fs::create_dir(&root).map_err(|_|"Cannot create project folder. Choose a new name and writable location.")?;
    // Original, dependency-free SwiftPM library starter following the documented xtool structure.
    let sources=root.join("Sources").join(name);
    fs::create_dir(root.join("Sources")).and_then(|_|fs::create_dir(&sources)).map_err(|_|"Project folder created, but source folder creation failed. Choose a new project name.")?;
    let package=format!("// swift-tools-version: 6.0\nimport PackageDescription\n\nlet package = Package(\n    name: \"{name}\",\n    platforms: [.iOS(.v17)],\n    products: [.library(name: \"{name}\", targets: [\"{name}\"])],\n    targets: [.target(name: \"{name}\")]\n)\n");
    let config=format!("version: 1\nbundleID: com.example.{name}\n");
    let app=format!("import SwiftUI\n\n@main\nstruct {name}App: App {{\n    var body: some Scene {{\n        WindowGroup {{\n            ContentView()\n        }}\n    }}\n}}\n");
    let view="import SwiftUI\n\nstruct ContentView: View {\n    var body: some View {\n        VStack(spacing: 16) {\n            Image(systemName: \"sparkles\")\n                .font(.largeTitle)\n            Text(\"Hello from XDev\")\n                .font(.title2)\n        }\n        .padding()\n    }\n}\n";
    for (path,content) in [(root.join("Package.swift"),package),(root.join("xtool.yml"),config),(sources.join(format!("{name}App.swift")),app),(sources.join("ContentView.swift"),view.into())]{
        use std::io::Write;
        fs::OpenOptions::new().write(true).create_new(true).open(path).and_then(|mut f|f.write_all(content.as_bytes())).map_err(|_|"Could not finish constructing the project. Existing files were not overwritten.")?;
    }
    Ok(root)
}
#[cfg(test)]
mod tests{
    use super::*;
    #[test]fn new_project_never_overwrites(){let t=tempfile::tempdir().unwrap();let p=create(t.path(),"MyApp").unwrap();assert!(p.join("Package.swift").is_file());assert!(p.join("Sources/MyApp/ContentView.swift").is_file());assert!(create(t.path(),"MyApp").is_err());for n in ["../other","-a","CON","a b","a/b",""]{assert!(create(t.path(),n).is_err());}}
}
