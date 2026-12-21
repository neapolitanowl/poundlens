# Security

## Reporting

Enable [private vulnerability reporting](https://docs.github.com/en/code-security/security-advisories/working-with-repository-security-advisories/configuring-private-vulnerability-reporting-for-a-repository) in GitHub and report via the repository's Security tab. Do not publish credentials, exploitable details or private information in a public issue. Use a dedicated private project channel for sensitive corrections. Ordinary data corrections can be reported separately via issues.

## Deployment

- No visitor account, writable public API, public database, or payment secrets. Serve only the allowlisted static files in apps/web. Never put raw CSVs, DuckDB, logs, local dependencies, credentials or private reports there.
- The pages restrict scripts and other resource sources using CSP, and links use safe URL handling. Cloudflare Pages additionally applies the checked-in _headers file (CSP, anti-framing, MIME sniffing prevention, referrer policy, HSTS and permissions policy). GitHub Pages does not apply these custom response headers.
- Protect GitHub and hosting accounts with two-factor authentication, keep recovery codes offline, and restrict any connected deployment app to this repository.
- Protect main and require CI before merging. Review Actions changes, use least privilege for tokens, and do not let automated data PRs merge themselves. Enable dependency/security alerts where available. Pin reviewed action revisions when practical and keep them updated.
- Back up the repository and reviewed snapshots independently; retain an earlier deployable release. Keep GitHub Pages as a fallback if deploying to Cloudflare Pages. Monitor availability and respond to abuse via the host.
- No protection guarantees that a site never goes offline or is compromised. Test the deployed site's effective response headers; static hosting limits, abuse policies and account security still matter.
