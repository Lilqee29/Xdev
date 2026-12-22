//! Open VSX metadata and explicitly reviewed, checksum-verified static VSIX imports.
//! Never extracts files or executes packages. Only the fixed registry and its storage host
//! may be contacted; the caller cannot supply a URL.
use reqwest::{blocking::Client, Url};
use serde::Serialize;
use serde_json::Value;
use sha2::{Digest, Sha256};
use std::{io::Read, time::Duration};

const MAX_METADATA: usize = 1024 * 1024;
const MAX_VSIX: usize = 16 * 1024 * 1024;

#[derive(Serialize)]
pub(crate) struct ExtensionListing {
    namespace: String,
    name: String,
    version: String,
    display_name: String,
    description: String,
}
#[derive(Serialize)]
pub(crate) struct ExtensionDetails {
    namespace: String,
    name: String,
    version: String,
    license: String,
    target_platform: String,
    checksum: Option<String>,
    blocked_reason: Option<String>,
}

fn valid_id(s: &str) -> bool {
    !s.is_empty() && s.len() <= 100 && s != "." && s != ".."
        && s.bytes().all(|b| b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_' | b'.'))
}
fn valid_version(v: &str) -> bool {
    v.len() <= 50 && semver::Version::parse(v).is_ok()
}
fn field(v: &Value, key: &str, max: usize) -> String {
    v.get(key).and_then(Value::as_str).unwrap_or_default()
        .chars().filter(|c| !c.is_control()).take(max).collect()
}
fn parse(raw: &[u8]) -> Result<Vec<ExtensionListing>, String> {
    let value: Value = serde_json::from_slice(raw).map_err(|_| "Unexpected Open VSX response.")?;
    let entries = value.get("extensions").and_then(Value::as_array).ok_or("Unexpected Open VSX extension list.")?;
    Ok(entries.iter().take(30).filter_map(|v| {
        let namespace = v.get("namespace").and_then(Value::as_str)?.to_owned();
        let name = v.get("name").and_then(Value::as_str)?.to_owned();
        let version = v.get("version").and_then(Value::as_str)?.to_owned();
        if !valid_id(&namespace) || !valid_id(&name) || !valid_version(&version) { return None; }
        let display_name = field(v, "displayName", 100);
        Some(ExtensionListing {
            namespace, name: name.clone(), version,
            display_name: if display_name.is_empty() { name } else { display_name },
            description: field(v, "description", 350),
        })
    }).collect())
}
fn allowed_url(url: &Url) -> bool {
    url.scheme() == "https"
        && matches!(url.host_str(), Some("open-vsx.org" | "openvsxorg.blob.core.windows.net"))
        && url.port_or_known_default() == Some(443)
        && url.username().is_empty() && url.password().is_none()
}
fn client() -> Result<Client, String> {
    Client::builder()
        .timeout(Duration::from_secs(30))
        .connect_timeout(Duration::from_secs(8))
        .redirect(reqwest::redirect::Policy::custom(|attempt| {
            if attempt.previous().len() >= 4 || !allowed_url(attempt.url()) {
                attempt.error("Unexpected registry redirect.")
            } else { attempt.follow() }
        }))
        .build().map_err(|_| "Registry client unavailable.".into())
}
fn read(client: &Client, url: Url, limit: usize) -> Result<Vec<u8>, String> {
    if !allowed_url(&url) { return Err("Open VSX returned an unexpected download host.".into()); }
    let response = client.get(url).header("User-Agent", "XDev-marketplace").send()
        .map_err(|_| "Could not reach Open VSX or its package storage.")?;
    if !response.status().is_success() {
        return Err("Open VSX did not return a successful response.".into());
    }
    if response.content_length().is_some_and(|size| size > limit as u64) {
        return Err(format!("Registry response exceeds {} KiB.", limit / 1024));
    }
    let mut bytes = Vec::new();
    response.take(limit as u64 + 1).read_to_end(&mut bytes).map_err(|_| "Registry response could not be read.")?;
    if bytes.len() > limit { return Err(format!("Registry response exceeds {} KiB.", limit / 1024)); }
    Ok(bytes)
}
fn fetch(query: String) -> Result<Vec<ExtensionListing>, String> {
    let query = query.trim();
    if query.is_empty() || query.chars().count() > 80 || query.chars().any(|c| c.is_control()) {
        return Err("Use a search term of 1–80 characters.".into());
    }
    let mut url = Url::parse("https://open-vsx.org/api/-/search").map_err(|_| "Invalid registry URL.")?;
    url.query_pairs_mut().append_pair("query", query).append_pair("size", "30").append_pair("offset", "0");
    parse(&read(&client()?, url, MAX_METADATA)?)
}
fn allowed_license(s: &str) -> bool {
    // Conservative allowlist for static automatic imports; no inference from descriptions or
    // complex SPDX expressions. The actual manifest must also match before installation.
    matches!(s, "MIT" | "Apache-2.0" | "BSD-2-Clause" | "BSD-3-Clause" | "ISC" | "CC0-1.0" | "Unlicense" | "0BSD")
}
fn file_url(v: &Value, key: &str) -> Option<Url> {
    let url = Url::parse(v.get("files")?.get(key)?.as_str()?).ok()?;
    allowed_url(&url).then_some(url)
}
fn parse_metadata(raw: &[u8], namespace: &str, name: &str, version: &str) -> Result<(ExtensionDetails, Option<Url>, Option<Url>), String> {
    let value: Value = serde_json::from_slice(raw).map_err(|_| "Unexpected Open VSX package metadata.")?;
    if !value.get("namespace").and_then(Value::as_str).is_some_and(|s| s.eq_ignore_ascii_case(namespace))
        || !value.get("name").and_then(Value::as_str).is_some_and(|s| s.eq_ignore_ascii_case(name))
        || value.get("version").and_then(Value::as_str) != Some(version) {
        return Err("The registry response did not match the reviewed extension and version.".into());
    }
    let license = value.get("license").and_then(Value::as_str).unwrap_or("").to_string();
    let download = file_url(&value, "download");
    let checksum_url = file_url(&value, "sha256");
    let blocked_reason = if !allowed_license(&license) {
        Some("Automatic import requires a supported explicit permissive license.")
    } else if value.get("namespaceOwnershipConflict").and_then(Value::as_bool) == Some(true) {
        Some("The registry reports a namespace ownership conflict.")
    } else if value.get("downloadable").and_then(Value::as_bool) == Some(false) {
        Some("This registry version is not available for automatic download.")
    } else if download.is_none() || checksum_url.is_none() {
        Some("A trusted download URL and SHA-256 checksum are required. Reviewed local VSIX import is still available.")
    } else { None };
    let details = ExtensionDetails {
        namespace: namespace.to_owned(), name: name.to_owned(), version: version.to_owned(),
        license: if license.is_empty() { "Unknown".into() } else { field(&value, "license", 100) },
        target_platform: field(&value, "targetPlatform", 50),
        checksum: None, blocked_reason: blocked_reason.map(str::to_string),
    };
    Ok((details, download, checksum_url))
}
fn normalized_hash(s: &str) -> Option<String> {
    let s = s.trim();
    (s.len() == 64 && s.bytes().all(|c| c.is_ascii_hexdigit())).then(|| s.to_ascii_lowercase())
}
fn archive_matches(bytes: &[u8], checksum: &str) -> bool {
    bytes.len() <= MAX_VSIX && bytes.starts_with(b"PK\x03\x04") && format!("{:x}", Sha256::digest(bytes)) == checksum
}
fn review(client: &Client, namespace: &str, name: &str, version: &str) -> Result<(ExtensionDetails, Option<Url>), String> {
    if !valid_id(namespace) || !valid_id(name) || !valid_version(version) {
        return Err("Invalid Open VSX extension identity or version.".into());
    }
    let mut url = Url::parse("https://open-vsx.org/api/").map_err(|_| "Invalid registry URL.")?;
    url.path_segments_mut().map_err(|_| "Invalid registry URL.")?.pop_if_empty().extend([namespace, name, version]);
    let raw = read(client, url, MAX_METADATA)?;
    let (mut details, download, checksum_url) = parse_metadata(&raw, namespace, name, version)?;
    if details.blocked_reason.is_none() {
        let checksum_url = checksum_url.ok_or("Missing registry checksum.")?;
        let checksum = read(client, checksum_url, 1024)?;
        details.checksum = std::str::from_utf8(&checksum).ok().and_then(normalized_hash);
        if details.checksum.is_none() {
            details.blocked_reason = Some("The registry checksum format was invalid.".into());
        }
    }
    Ok((details, download))
}

#[tauri::command]
pub(crate) async fn marketplace_search(query: String) -> Result<Vec<ExtensionListing>, String> {
    tauri::async_runtime::spawn_blocking(move || fetch(query)).await.map_err(|_| "Registry search failed.".to_owned())?
}
#[tauri::command]
pub(crate) async fn marketplace_details(namespace: String, name: String, version: String) -> Result<ExtensionDetails, String> {
    tauri::async_runtime::spawn_blocking(move || review(&client()?, &namespace, &name, &version).map(|(details, _)| details))
        .await.map_err(|_| "Registry package review failed.".to_owned())?
}
#[tauri::command]
pub(crate) async fn marketplace_download(namespace: String, name: String, version: String, license: String, checksum: String) -> Result<tauri::ipc::Response, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let checksum = normalized_hash(&checksum).ok_or("Review the package checksum before downloading.")?;
        let client = client()?;
        let (details, download) = review(&client, &namespace, &name, &version)?;
        if let Some(reason) = details.blocked_reason { return Err(reason); }
        if details.license != license || details.checksum.as_deref() != Some(checksum.as_str()) {
            return Err("The package metadata changed since review. Review it again before downloading.".into());
        }
        let bytes = read(&client, download.ok_or("Missing registry download.")?, MAX_VSIX)?;
        if !archive_matches(&bytes, &checksum) {
            return Err("The downloaded VSIX did not match its registry SHA-256 checksum.".into());
        }
        // Raw IPC ArrayBuffer; never write the downloaded archive or extension scripts to disk.
        Ok(tauri::ipc::Response::new(bytes))
    }).await.map_err(|_| "Registry download failed.".to_owned())?
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn validates_registry_identity() {
        let data = br#"{"extensions":[{"namespace":"example","name":"swift-snippets","displayName":"Swift Snippets","description":"Example","version":"1.0.0"},{"namespace":"../bad","name":"x","version":"1.0.0"}]}"#;
        let results = parse(data).unwrap();
        assert_eq!(results.len(), 1);
        assert_eq!(results[0].name, "swift-snippets");
        assert!(parse(b"{}").is_err());
        assert!(!valid_version("latest"));
    }
    #[test] fn checks_archive_hash_and_zip_header() {
        let bytes = b"PK\x03\x04sample";
        let hash = format!("{:x}", Sha256::digest(bytes));
        assert!(archive_matches(bytes, &hash));
        assert!(!archive_matches(b"PK\x03\x04changed", &hash));
        assert!(!archive_matches(b"notzip", &format!("{:x}", Sha256::digest(b"notzip"))));
    }
    #[test] fn restricts_download_hosts_and_ports() {
        for url in ["http://open-vsx.org/x", "https://open-vsx.org.evil.test/x", "https://evil@open-vsx.org/x",
            "https://open-vsx.org:8443/x", "https://localhost/x", "file:///test"] {
            assert!(!allowed_url(&Url::parse(url).unwrap()));
        }
        assert!(allowed_url(&Url::parse("https://open-vsx.org/api/test").unwrap()));
        assert!(allowed_url(&Url::parse("https://openvsxorg.blob.core.windows.net/test").unwrap()));
    }
    #[test] fn restricts_registry_import_and_pins_review_identity() {
        let raw = br#"{"namespace":"example","name":"snippet","version":"1.0.0","license":"MIT","files":{"download":"https://open-vsx.org/file","sha256":"https://open-vsx.org/file.sha256"}}"#;
        let (d, package, sha) = parse_metadata(raw, "Example", "snippet", "1.0.0").unwrap();
        assert!(package.is_some() && sha.is_some() && d.blocked_reason.is_none());
        assert!(parse_metadata(raw, "example", "snippet", "1.0.1").is_err());
        let no_license = String::from_utf8(raw.to_vec()).unwrap().replace("MIT", "GPL-3.0");
        assert!(parse_metadata(no_license.as_bytes(), "example", "snippet", "1.0.0").unwrap().0.blocked_reason.is_some());
        assert!(normalized_hash("bad").is_none());
        assert_eq!(normalized_hash(&"A".repeat(64)), Some("a".repeat(64)));
    }
}
