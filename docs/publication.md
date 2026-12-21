# Public release checklist (v1.3.0)

## Source and scope
- The exact IPSA files used by the site are identified by year, URL, capture date, row count and SHA-256. The 2010–11 to 2026–27 archive includes current-year partial data.
- No private-home or ownership inference is made from an accommodation claim. Payment decisions and verified compliance outcomes are separate from criminal findings.
- The curated IPSA and Commons cases and original statement are a starter editorial registry, not a complete list. News search results are independent, unreviewed external results.
- Portraits are live official Parliament thumbnails for confirmed identities with individually matched attribution. They can change and need reviewing against the official photography terms. Missing or unverified images use a neutral silhouette.
- Do not publish raw CSVs, raw free-text narratives, journey endpoints, staff personal information, local database files, secrets, or download archives containing private material.
- Report corrections via GitHub Issues. For privacy or security reports, use GitHub private vulnerability reporting if enabled; do not post a person's private information publicly.

## Acceptance checks
1. Stop the old Python server, run the complete release from port 8010 and check the v1.3.0 header and /release.json.
2. Open Graeme Downie in 2025–26: verify rent, accommodation council tax, TV-licence rows, scope filters and amount drill-down.
3. Open 2014–15, select accommodation TV licence as spending measure, open a member and confirm the historical rule link.
4. Compare two MPs. Switch light/dark and reload; confirm the theme persists. Check mobile.
5. Verify party totals and the selected MP year, the separate government explorer and the corrected 2004–05 defence breakdown and source-linked correction. Test new home searches and the About page.
6. Inspect the exact data and sources you want to publish; verify the static file allowlist and CI.
7. Merge the feature/release branch into main. Enable GitHub Actions as the Pages source; set POUNDLENS_PUBLISH=true and run Publish PoundLens on main.

No claim that a named individual acted illegally is generated from a spending value. This is an independent information service, not endorsed by IPSA or Parliament. Site output is hosted within GitHub Pages terms and limits, not a commercial transaction service.

## Additional v1.2.1 checks

- Check the five Public records tabs, CSV exports and underlying official links.
- Check each MP activity section on a verified identity. Live APIs may be unavailable; the UI must offer the official profile rather than infer a record.
- Confirm CPI mode changes historical amounts only; incomplete years remain unavailable.
- Confirm the donation popup is only opened by an explicit click and the direct external fallback works. Configure the provider's suggested amounts and thank-you before publication. Don't present a payment as successful without the provider's confirmation.
- Review new snapshot dates and scope, including the Electoral Commission source discrepancy. On every update, keep curated evidence separate from live searches.

## Navigation cache check (v1.3.0)

- Open every page, use the brand or Home link, and verify that it targets `index.html?v=1.3.0`. Test both forms and legacy MP bookmarks. The unversioned public URL remains valid; it may retain older cached content temporarily.

## All-year directory and ministerial travel (v1.3.0)

- Search Andy Burnham while 2025–26 or 2026–27 is selected; historical years are offered and unavailable amounts are never shown as zero. Test a current MP without an expense record, a constituency search, and a disabled live API. Confirm party totals and CSV scope have not changed.
- Compare the five ministerial travel rows to the linked 15 December 2026 Cabinet Office preview. Pending costs are displayed as pending; this return is not national or personal expenditure.
- Manual IPSA Ingest uses a fresh review candidate. Automatic refresh remains the weekly Refresh data candidate workflow; no reviewed snapshot is replaced without an explicit merge.


## Linked ministerial disclosures and mobile profile (v1.4.0)

- Review every included source row against the original government tables. The four tables contain 5, 4, 8 and 23 rows (40 total). Validate verified Parliament IDs separately from source names. Do not infer links for unmatched people.
- Check that the World Cup travel cell is preserved as `£9,919,24`, displayed approximately, and excluded from exact sums until the source is corrected or independently confirmed; verify Los Angeles total £12,665.53 and three July hospitality values £1,200, £56 and £950. Keep group flight reporting separate.
- Verify each event link (date and event/provider), source URL, government response where reported and policy context. No automatic finding of misconduct. Verify that the ministerial page can be opened from the search directory and MP report, and that a third-party hospitality figure is not added to travel or IPSA totals.
- On an actual mobile browser, open a long MP expense profile from a scrolled list, scroll to the bottom, use the Individual claims shortcut, then close it. The underlying page must not move while open, and closing must preserve the original position. Check both themes and horizontal tables.


## v1.5.0 release review

- 15 complete reviewed online table previews / 138 displayed source rows. Check each row, match identity and source links, retain unresolved names; do not infer party for unmatched records. Online previews, not all underlying government disclosures.
- Validate nil/N/A/pending, malformed DCMS World Cup amount, and five displayed arithmetic mismatches. Do not combine estimated hospitality, public trip costs, IPSA payments, contracts, donations or press estimates.
- Verify same-event and same-provider links independently. Provider-name lookup into contracts is a search lead, not a verified financial connection.
- Check deep links for the expense category and party, pagination, dark/light themes and small-screen navigation. Coverage statistics must use current source metadata.
- Do not enable visitor tracking without reviewing privacy and content security; only publish actual aggregated site-specific measurements. No analytics connected in this release.

### Named political donors (v1.5)
The dated Electoral Commission register snapshot at `apps/web/transparency/donors.json` contains all 600 visible Q3 2026 results from the documented accepted-date search (captured 21 December 2026). It excludes residential addresses and postcodes. The four funding types are kept distinct: cash (£81,469,496.35), non-cash support (£396,639.92), public funds (£5,475,848), and exempt trust (£1,000). These are register-row amounts, not a reconciliation of the separate Electoral Commission quarterly press summary or personal MP income. Twenty-three entries have a displayed accepted date of 30 June; preserved and flagged. Names and primary record references can be searched and exported. The source is a reviewed snapshot, not a live feed or a complete historical donation archive. Refresh only after a new official capture, uniqueness and totals validation, and review the source scope and date anomalies. Do not add the register and quarterly totals together. Donor-industry/policy timelines distinguish chronology from evidence of influence or rule-breaking.

## v2.0.0 review gates

- Compare the source snapshots before and after; no sum of hospitality, cash donations, contracts, IPSA annual spend or government travel across unlike measures.
- Confirm graph dates, exact row references, distinct estimated and reported values, and safe identity joins. The World Cup source formatting remains unresolved; no automatic legal finding or conclusion about the purpose of a trip.
- Check clearly labelled ONS comparisons and Treasury sub-function parent sums, plus available/missing years.
- Exercise consent before tag loading, reject, accept, revoke, mobile theme and scroll, donor filter and source links. Verify GA Enhanced Measurement is disabled and no raw search/URL query values enter analytics.
- Generated SEO pages are built after the static snapshot verifier; inspect sitemap and sample real MP and minister pages before release. Review candidate journey details separately, including location disclosure. Do not publish unidentified addresses or exact home postcodes.
- Social drafts remain subject to review. An external account or access token is not included in the code.
