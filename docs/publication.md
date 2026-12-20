# Public release checklist (v1.0.0)

## Source and scope
- The exact IPSA files used by the site are identified by year, URL, capture date, row count and SHA-256. The 2010–11 to 2026–27 archive includes current-year partial data.
- No private-home or ownership inference is made from an accommodation claim. Payment decisions and verified compliance outcomes are separate from criminal findings.
- The nine curated official cases are a starter editorial registry, not a complete list. News search results are independent, unreviewed external results.
- Portraits are live official Parliament thumbnails for confirmed identities with individually matched attribution. They can change and need reviewing against the official photography terms. Missing or unverified images use a neutral silhouette.
- Do not publish raw CSVs, raw free-text narratives, journey endpoints, staff personal information, local database files, secrets, or download archives containing private material.
- Report corrections via GitHub Issues. For privacy or security reports, use GitHub private vulnerability reporting if enabled; do not post a person's private information publicly.

## Acceptance checks
1. Stop the old Python server, run the complete release from port 8010 and check the v1.0 header and /release.json.
2. Open Graeme Downie in 2025–26: verify rent, accommodation council tax, TV-licence rows, scope filters and amount drill-down.
3. Open 2014–15, select accommodation TV licence as spending measure, open a member and confirm the historical rule link.
4. Compare two MPs. Switch light/dark and reload; confirm the theme persists. Check mobile.
5. Inspect the exact data and sources you want to publish; verify the static file allowlist and CI.
6. Merge the feature/release branch into main. Enable GitHub Actions as the Pages source; set POUNDLENS_PUBLISH=true and run Publish PoundLens on main.

No claim that a named individual acted illegally is generated from a spending value. This is an independent information service, not endorsed by IPSA or Parliament. Site output is hosted within GitHub Pages terms and limits, not a commercial transaction service.
