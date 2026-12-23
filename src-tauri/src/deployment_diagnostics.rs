//! Classify process output without forwarding arbitrary command text or credentials.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub(crate) enum Phase {
    #[default]
    Starting,
    Planning,
    Compiling,
    Compiled,
    Provisioning,
    Signing,
    Packaging,
}
impl Phase {
    pub(crate) fn observe(&mut self, line: &str) {
        let line = line.trim();
        let next = if line == "Planning..." { Self::Planning }
            else if line == "Building for debugging..." || line == "Building for production..." { Self::Compiling }
            else if line.starts_with("Build complete!") { Self::Compiled }
            else if percent(line, "Provisioning").is_some() { Self::Provisioning }
            else if percent(line, "Signing").is_some() { Self::Signing }
            else if line == "Packaging..." || percent(line, "Packaging").is_some() { Self::Packaging }
            else { return };
        // stdout and stderr are independent pipes; don't regress on a delayed line.
        if next as u8 > *self as u8 { *self = next; }
    }
    pub(crate) fn description(self) -> &'static str { match self {
        Self::Starting => "before build planning was observed",
        Self::Planning => "during build planning",
        Self::Compiling => "during Swift compilation",
        Self::Compiled => "after Swift compilation, before provisioning or signing progress was observed",
        Self::Provisioning => "during or after provisioning",
        Self::Signing => "during or after signing",
        Self::Packaging => "during or after IPA packaging",
    } }
}
fn percent(line: &str, phase: &str) -> Option<u8> {
    let prefix = format!("[{phase}] ");
    line.strip_prefix(&prefix)?.trim().strip_suffix('%')?.parse::<u8>().ok().filter(|v| *v <= 100)
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum Failure { ServiceUnavailable, Timeout, MissingHeaders, AuthRejected, Signing, Provisioning, NoEligibleDevices, Network, Permission, Other }
impl Failure {
    pub(crate) fn message(self) -> &'static str { match self {
        Self::ServiceUnavailable => "Signing or development service reported an HTTP gateway/service error (502/503/504). Retry later on a working internet connection; do not reset pairing or credentials.",
        Self::Timeout => "A development service request timed out. Check internet access from WSL and retry once.",
        Self::MissingHeaders => "xtool reported missing Anisette authentication headers. This may indicate an upstream service failure; check xtool's status/issues before changing sign-in.",
        Self::AuthRejected => "An authentication or session error was reported by the development service. Check the existing xtool setup locally; never share credentials.",
        Self::Signing => "A certificate or code-signing error was reported. Check the existing signing setup in xtool.",
        Self::NoEligibleDevices => "Provisioning rejected (HTTP 409): Apple reports no eligible iOS devices matching the signing team. Check registered devices locally with xtool ds devices. A verified wireless tunnel is not developer-team registration. Do not reset pairing or revoke certificates.",
        Self::Provisioning => "A provisioning-profile error was reported. Check the existing team and signing setup in xtool.",
        Self::Network => "A DNS, TLS or network connection error was reported. Check internet access in WSL; the phone tunnel alone is not sufficient.",
        Self::Permission => "A filesystem permission or disk-space error was reported. Check the project and WSL storage.",
        Self::Other => "xtool reported an unclassified error. Use the Build-only and Package signed IPA actions to isolate it; inspect any detailed output locally without sharing private values.",
    } }
}
pub(crate) fn classify(line: &str) -> Option<Failure> {
    let lower = line.to_ascii_lowercase();
    let text = lower.trim();
    // Do not interpret normal progress or ordinary source text as a service failure.
    let error = text.starts_with("error:") || text.contains(": error:") || text.contains("fatal error:")
        || text.contains("httpclienterror.") || text.contains("decodingerror.");
    if !error { return None; }
    let known = if text.contains("there are no current ios devices on this team matching the provided device ids") { Failure::NoEligibleDevices }
    else if text.contains("bad gateway") || text.contains("service unavailable") || text.contains("gateway timeout")
        || ["http 502", "http 503", "http 504", "status code 502", "status code 503", "status code 504", "status code: 502", "status code: 503", "status code: 504"].iter().any(|p| text.contains(*p)) { Failure::ServiceUnavailable }
    else if text.contains("keynotfound") && (text.contains("x-apple-i-md") || text.contains("anisette")) { Failure::MissingHeaders }
    else if text.contains("deadlineexceeded") || text.contains("timed out") || text.contains("timeout") { Failure::Timeout }
    else if text.contains("-80045") || text.contains("authentication failed") || text.contains("session expired") || text.contains("not authenticated") || text.contains("unauthorized") || text.contains("not logged in") { Failure::AuthRejected }
    else if text.contains("provisioning profile") || text.contains("provisioningprofile") { Failure::Provisioning }
    else if text.contains("certificate") || text.contains("code signing") || text.contains("codesign") { Failure::Signing }
    else if text.contains("could not resolve") || text.contains("dns") || text.contains("tls") || text.contains("connection refused") || text.contains("network is unreachable") { Failure::Network }
    else if text.contains("permission denied") || text.contains("no space left on device") || text.contains("disk full") { Failure::Permission }
    else { Failure::Other };
    Some(known)
}
pub(crate) fn remember(previous: Option<Failure>, next: Option<Failure>) -> Option<Failure> {
    match (previous, next) {
        (Some(old), None | Some(Failure::Other)) => Some(old),
        (_, Some(new)) => Some(new),
        (None, None) => None,
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn identifies_post_compile_failure_without_assuming_provisioning_started() {
        let mut p = Phase::default();
        p.observe("Planning..."); p.observe("Building for debugging..."); p.observe("Build complete! (0.7s)");
        assert_eq!(p, Phase::Compiled);
        assert!(p.description().contains("before provisioning"));
        p.observe("[Signing] 99% private"); assert_eq!(p, Phase::Compiled);
        p.observe("[Provisioning] 100%"); p.observe("[Signing]  0%"); p.observe("[Provisioning] 100%"); assert_eq!(p, Phase::Signing);
    }
    #[test] fn classifies_upstream_failures_and_never_echoes_private_content() {
        for (line, expected) in [("Error: conflict status 409 ENTITY_ERROR: There are no current IOS devices on this team matching the provided device IDs. secret", Failure::NoEligibleDevices), ("Error: HTTP 502 Bad Gateway secret", Failure::ServiceUnavailable), ("Error: HTTPClientError.deadlineExceeded private", Failure::Timeout), ("Error: DecodingError.keyNotFound X-Apple-I-MD-M private", Failure::MissingHeaders), ("Error: This action cannot be completed (-80045) private", Failure::AuthRejected), ("Error: invalid code signing certificate private", Failure::Signing), ("Error: expired provisioning profile private", Failure::Provisioning), ("Error: something private", Failure::Other)] {
            let found = classify(line).unwrap(); assert_eq!(found, expected); assert!(!found.message().contains("private") || found == Failure::Other); assert!(!found.message().contains("secret"));
        }
        assert_eq!(classify("[Signing] 100%"), None);
        assert_eq!(classify("token=private Apple ID"), None);
        assert_eq!(remember(Some(Failure::ServiceUnavailable), Some(Failure::Other)), Some(Failure::ServiceUnavailable));
    }
}
