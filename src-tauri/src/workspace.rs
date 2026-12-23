use std::{fs, io::{Read, Seek, SeekFrom, Write}, path::{Path, PathBuf}};

const MAX_FILE_BYTES: u64 = 2 * 1024 * 1024;
const MAX_ENTRIES: usize = 10_000;

pub(crate) fn safe_component(name: &str) -> bool {
    let lower = name.to_ascii_lowercase();
    let device=lower.split('.').next().unwrap_or_default();
    if matches!(device,"con"|"prn"|"aux"|"nul"|"com1"|"com2"|"com3"|"com4"|"com5"|"com6"|"com7"|"com8"|"com9"|"lpt1"|"lpt2"|"lpt3"|"lpt4"|"lpt5"|"lpt6"|"lpt7"|"lpt8"|"lpt9"){return false;}
    !name.is_empty() && !name.starts_with('.') && !name.contains(['\\', ':'])
        && !name.chars().any(|c| c.is_control())
        && !name.ends_with(['.', ' '])
        && !matches!(lower.as_str(), "xtool" | "node_modules" | "build" | "dist" | "target" | "credentials" | "secrets")
        && !lower.contains("password") && !lower.contains("credential") && !lower.contains("secret")
        && !lower.contains("token") && !lower.contains("keychain")
}

pub(crate) fn editable(name: &str) -> bool {
    safe_component(name) && (matches!(name, "Package.resolved" | "Dockerfile" | "Makefile" | "CMakeLists.txt") || Path::new(name).extension()
        .and_then(|e| e.to_str()).is_some_and(|e| matches!(e.to_ascii_lowercase().as_str(),
            "swift" | "md" | "txt" | "yml" | "yaml" | "plist" | "strings" | "entitlements" | "storyboard" | "xib" | "json" | "js" | "jsx" | "ts" | "tsx" | "html" | "css" | "rs" | "toml" | "py" | "sh" | "ps1" | "c" | "h" | "cpp" | "hpp" | "cs" | "java" | "go" | "sql" | "xml" | "kt" | "vue" | "scss" | "bat" | "rb" | "php")))
}

fn is_link(meta: &fs::Metadata) -> bool {
    if meta.file_type().is_symlink() { return true; }
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        if meta.file_attributes() & 0x400 != 0 { return true; } // reparse points, including junctions
    }
    false
}

pub fn canonical_root(path: &Path) -> Result<PathBuf, String> {
    let root = path.canonicalize().map_err(|_| "Cannot open the selected folder.")?;
    if !root.is_dir() { return Err("Select a project folder.".into()); }
    Ok(root)
}

// The renderer receives only slash-separated paths relative to the selected root.
// Deny symlink/junction components, absolute paths and Windows NTFS streams.
pub fn confined_file(root: &Path, relative: &str) -> Result<PathBuf, String> {
    let parts: Vec<_> = relative.split('/').collect();
    if parts.len() > 25 || !parts.iter().all(|p| safe_component(p))
        || !parts.last().is_some_and(|p| editable(p)) {
        return Err("This path is not a supported project file.".into());
    }
    let mut path = root.to_path_buf();
    for (i, part) in parts.iter().enumerate() {
        path.push(part);
        let meta = fs::symlink_metadata(&path).map_err(|_| "Project file is missing or inaccessible.")?;
        if is_link(&meta) || (i + 1 < parts.len() && !meta.is_dir()) {
            return Err("Linked paths cannot be opened in XDev.".into());
        }
        if i + 1 == parts.len() && (!meta.is_file() || meta.len() > MAX_FILE_BYTES) {
            return Err("Only regular text files up to 2 MiB are supported.".into());
        }
    }
    let resolved = path.canonicalize().map_err(|_| "Cannot resolve project file.")?;
    if !resolved.starts_with(root) { return Err("File is outside the project.".into()); }
    Ok(resolved)
}

fn scan_tree(root: &Path) -> (Vec<String>,Vec<String>) {
    let mut result = Vec::new();
    let mut folders = Vec::new();
    let mut visited = 0;
    let mut stack = vec![(root.to_path_buf(), String::new(), 0usize)];
    while let Some((dir, prefix, depth)) = stack.pop() {
        if depth >= 20 || visited >= MAX_ENTRIES { continue; }
        let Ok(entries) = fs::read_dir(dir) else { continue };
        for entry in entries.flatten() {
            visited += 1;
            if visited > MAX_ENTRIES { break; }
            let Ok(name) = entry.file_name().into_string() else { continue };
            if !safe_component(&name) { continue; }
            let relative = if prefix.is_empty() { name.clone() } else { format!("{prefix}/{name}") };
            let Ok(meta) = fs::symlink_metadata(entry.path()) else { continue };
            if is_link(&meta) { continue; }
            if meta.is_dir() { folders.push(relative.clone()); stack.push((entry.path(), relative, depth + 1)); }
            else if meta.is_file() && meta.len() <= MAX_FILE_BYTES && editable(&name) { result.push(relative); }
        }
    }
    result.sort(); folders.sort();
    (result,folders)
}
pub fn list_tree(root:&Path)->(Vec<String>,Vec<String>){scan_tree(root)}
pub fn list_files(root:&Path)->Vec<String>{scan_tree(root).0}
pub fn list_folders(root:&Path)->Vec<String>{scan_tree(root).1}

pub fn read_text(root: &Path, relative: &str) -> Result<String, String> {
    let path = confined_file(root, relative)?;
    let file = fs::File::open(path).map_err(|_| "Cannot read project file.")?;
    let mut bytes = Vec::new();
    file.take(MAX_FILE_BYTES + 1).read_to_end(&mut bytes).map_err(|_| "Cannot read project file.")?;
    if bytes.len() as u64 > MAX_FILE_BYTES { return Err("File exceeds 2 MiB.".into()); }
    String::from_utf8(bytes).map_err(|_| "File is not UTF-8 text.".into())
}

pub fn save_text(root: &Path, relative: &str, content: &str, expected: &str) -> Result<(), String> {
    if content.len() as u64 > MAX_FILE_BYTES || expected.len() as u64 > MAX_FILE_BYTES { return Err("File exceeds 2 MiB.".into()); }
    let path = confined_file(root, relative)?;
    let mut file = fs::OpenOptions::new().read(true).write(true).open(&path).map_err(|_| "Cannot open project file for writing.")?;
    // Existing files only; check again after opening and before changing content.
    if confined_file(root, relative)? != path { return Err("Project file changed while opening it.".into()); }
    #[cfg(unix)]
    {
        use std::os::unix::fs::MetadataExt;
        let opened = file.metadata().map_err(|_| "Cannot inspect project file.")?;
        let current = fs::metadata(&path).map_err(|_| "Cannot inspect project file.")?;
        if opened.nlink() != 1 || opened.ino() != current.ino() || opened.dev() != current.dev() {
            return Err("Linked or moved project files cannot be saved.".into());
        }
    }
    // Compare the exact bytes from the same open handle before writing.
    // This detects external edits since the renderer's last known disk version.
    let mut previous = Vec::new();
    (&mut file).take(MAX_FILE_BYTES + 1).read_to_end(&mut previous).map_err(|_| "Cannot read current file version.")?;
    if previous.as_slice() != expected.as_bytes() { return Err("File changed on disk. Review external changes before saving.".into()); }
    file.seek(SeekFrom::Start(0)).map_err(|_| "Cannot seek project file.")?;
    file.write_all(content.as_bytes()).map_err(|_| "Cannot write project file.")?;
    file.set_len(content.len() as u64).map_err(|_| "Cannot update project file size.")?;
    file.sync_all().map_err(|_| "Cannot flush project file.".to_owned())
}

// New files are restricted to existing, non-linked directories in the opened project.
pub fn create_text(root:&Path,relative:&str)->Result<(),String>{
    let parts:Vec<_>=relative.split('/').collect();
    if parts.len()>25 || !parts.iter().all(|p|safe_component(p)) || !parts.last().is_some_and(|p|editable(p)) {return Err("Choose a supported relative source filename.".into());}
    let mut parent=root.to_path_buf();
    for part in &parts[..parts.len()-1] {
        parent.push(part);
        let meta=fs::symlink_metadata(&parent).map_err(|_|"Parent folder does not exist.")?;
        if is_link(&meta)||!meta.is_dir(){return Err("Linked or invalid parent folder.".into());}
    }
    let parent=parent.canonicalize().map_err(|_|"Cannot resolve parent folder.")?;
    if !parent.starts_with(root){return Err("File must be inside the open project.".into());}
    fs::OpenOptions::new().write(true).create_new(true).open(parent.join(parts[parts.len()-1])).map_err(|_|"Could not create file. It may already exist or be inaccessible.")?;
    Ok(())
}

// Create one folder within an existing confined parent. No recursive writes.
pub fn create_folder(root:&Path,relative:&str)->Result<(),String>{
    let parts:Vec<_>=relative.split('/').collect();
    if parts.len()>20 || !parts.iter().all(|p|safe_component(p)){return Err("Use a safe relative folder path.".into());}
    let mut parent=root.to_path_buf();
    for part in &parts[..parts.len()-1]{
        parent.push(part);
        let meta=fs::symlink_metadata(&parent).map_err(|_|"Parent folder does not exist.")?;
        if is_link(&meta)||!meta.is_dir(){return Err("Invalid or linked parent folder.".into());}
    }
    let parent=parent.canonicalize().map_err(|_|"Cannot resolve parent folder.")?;
    if !parent.starts_with(root){return Err("Folder is outside the project.".into());}
    fs::create_dir(parent.join(parts[parts.len()-1])).map_err(|_|"Folder already exists or could not be created.".into())
}
pub fn delete_text(root:&Path,relative:&str,expected:&str)->Result<(),String>{
    let path=confined_file(root,relative)?;
    if read_text(root,relative)?!=expected{return Err("File changed on disk; refresh and review before deleting.".into());}
    if confined_file(root,relative)?!=path{return Err("File moved; refresh first.".into());}
    fs::remove_file(path).map_err(|_|"Could not delete the file.".into())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn folders_and_guarded_delete(){
        let t=tempfile::tempdir().unwrap();let root=canonical_root(t.path()).unwrap();
        create_folder(&root,"Sources").unwrap();create_folder(&root,"Sources/Empty").unwrap();
        assert_eq!(list_folders(&root),["Sources","Sources/Empty"]);
        assert!(create_folder(&root,"../Escape").is_err());
        assert!(create_folder(&root,"Missing/Sub").is_err());
        create_text(&root,"Sources/Empty/New.swift").unwrap();
        assert!(delete_text(&root,"Sources/Empty/New.swift","different").is_err());
        delete_text(&root,"Sources/Empty/New.swift","").unwrap();
        assert!(!root.join("Sources/Empty/New.swift").exists());
        assert!(root.join("Sources/Empty").is_dir());
    }
    #[test]
    fn editable_file_roundtrip_and_traversal_denial() {
        let sandbox = tempfile::tempdir().unwrap();
        let root = canonical_root(sandbox.path()).unwrap();
        fs::create_dir(root.join("Sources")).unwrap();
        fs::write(root.join("Sources/App.swift"), "Hello world!").unwrap();
        fs::write(root.join(".env"), "secret").unwrap();
        assert_eq!(list_files(&root), ["Sources/App.swift"]);
        assert_eq!(read_text(&root, "Sources/App.swift").unwrap(), "Hello world!");
        save_text(&root, "Sources/App.swift", "Hi", "Hello world!").unwrap();
        assert_eq!(read_text(&root, "Sources/App.swift").unwrap(), "Hi");
        for path in ["../escape.swift", "/etc/passwd", "Sources\\App.swift", "Sources/App.swift:alt", ".env"] {
            assert!(confined_file(&root, path).is_err());
        }
    }
    #[test]
    fn guarded_save_preserves_external_edits() {
        let t = tempfile::tempdir().unwrap();
        let root = canonical_root(t.path()).unwrap();
        fs::write(root.join("App.swift"), "original").unwrap();
        fs::write(root.join("App.swift"), "agent edit").unwrap();
        assert!(save_text(&root, "App.swift", "local edit", "original").is_err());
        assert_eq!(read_text(&root, "App.swift").unwrap(), "agent edit");
        save_text(&root, "App.swift", "local edit", "agent edit").unwrap();
        assert_eq!(read_text(&root, "App.swift").unwrap(), "local edit");
    }
    #[test]
    fn new_file_confined_and_no_overwrite(){
        let t=tempfile::tempdir().unwrap();let root=canonical_root(t.path()).unwrap();
        fs::create_dir(root.join("Sources")).unwrap();
        create_text(&root,"Sources/New.swift").unwrap();
        assert!(create_text(&root,"Sources/New.swift").is_err());
        assert!(create_text(&root,"../New.swift").is_err());
        assert!(create_text(&root,"missing/New.swift").is_err());
        assert!(create_text(&root,"secrets.json").is_err());
    }
    #[cfg(unix)]
    #[test]
    fn rejects_symlinks_and_hardlink_writes() {
        use std::os::unix::fs::symlink;
        let sandbox = tempfile::tempdir().unwrap();
        let outer = sandbox.path().join("Outer.swift");
        fs::write(&outer, "Outside").unwrap();
        let inner = sandbox.path().join("root");
        fs::create_dir(&inner).unwrap();
        let root = canonical_root(&inner).unwrap();
        symlink(&outer, root.join("Link.swift")).unwrap();
        assert!(read_text(&root, "Link.swift").is_err());
        fs::hard_link(&outer, root.join("Hard.swift")).unwrap();
        assert!(save_text(&root, "Hard.swift", "Inside", "Outside").is_err());
        assert_eq!(fs::read_to_string(&outer).unwrap(), "Outside");
    }
}
