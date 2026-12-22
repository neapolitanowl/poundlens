# PoundLens 2.2.5 — readable profiles and cross-office transparency

Prepared 22 December 2026. This is a cumulative overlay of the active project,
including the existing public data. It is not a replacement Git repository.
No remote repository, deployed website or social account was modified.

## Install and verify locally

Stop the previous server (Ctrl-C). Check `git status` and back up or commit your
local work before extracting: the archive overwrites included paths. Use a new
branch from your current intended base branch. If the branch already exists,
switch to it instead of creating it again.

```bash
cd /Users/dom/gitrepo/poundlens
git status --short
git switch -c release/v2.2.5
unzip -o "$HOME/Downloads/poundlens-v2.2.5-release.zip" -d "$PWD"
cat apps/web/release.json
source .venv/bin/activate
python3 -m pip install -e .
python3 -m pip install -r requirements/warehouse.txt
python3 -m pip install pillow requests
python3 -m unittest discover -s tests/unit -b
python3 -m unittest discover -s tests/integration -b
node --test tests/web/*.test.mjs
node scripts/build-review-index.mjs
python3 scripts/check-public.py
python3 -m http.server 8025 --bind 127.0.0.1 --directory apps/web
```

Open http://127.0.0.1:8025/index.html in a private browser window. Confirm the
footer says v2.2.5. In a second terminal, with the virtualenv active:

```bash
curl -fsS http://127.0.0.1:8025/release.json
python3 -m pip install 'playwright>=1.50,<2'
python3 -m playwright install chromium
export POUNDLENS_BASE=http://127.0.0.1:8025/
for test in smoke-v2 smoke-release smoke-v223 smoke-v224 smoke-v225; do
  python3 scripts/"$test".py || break
done
```

## Changes

- All MP profiles use uniformly sized action buttons, a responsive shortcut
  grid, and a consistent year selector. The household-bills comparison section
  has been removed, without removing published residential expense categories
  or the separate MP-to-MP comparison. Missing selected-year records display
  unavailable, not £0. Former members with confirmed Parliament IDs get the same
  government and interests register links. Named former mayors get their
  separate role page directly from search results and profiles.
- A brief reason sits below the recorded party on the ministerial card;
  archive cards use the same template. Where independently reviewed context
  exists it cites the source, otherwise it describes the published purpose and
  explicitly says what has not been independently established. Research covers
  examples including the ADEX defence visit, Paralympics trips, Cannes film
  showcase, UNESCO visit, World Cup trip and the Polish warship launch.
  It does not invent itinerary, intent or expense authorisation.
- The separately reported group-cost breakdown is visible without expanding
  evidence details. It does not add to the official total; the current example
  is a media report of an FOI response, not an independently acquired FOI file.
- Councils hide unverified mayor cards and provide a named current regional
  mayor link to the person's source-backed public-office records. The separate
  councillor directory is still available. Service cards have consistent fields
  and retain sign semantics, with a three/two/one-column layout.
- Dedicated public office records page for 14 named regional mayors and two
  former mayors. The source directory includes expense and allowance sources,
  gifts/hospitality and interests where located. Links to older Commons records
  and Electoral Commission search are kept separate from personal payments.
- Actual itemised rows: 269 dated City Hall gifts/hospitality entries for
  Sadiq Khan, plus seven approved GLA expense rows; Andy Burnham's 29 selected
  GMCA declarations alongside the existing nine annual remuneration/account
  periods; 15 Boris Johnson GLA expenses and nine historical parliamentary
  outside-earnings rows; 25 reviewed declarations for other regional mayors, including Tracy Brabin, Steve Rotheram and Helen Godwin.
  Values remain as reported, including per-ticket valuations, declined offers,
  charitable transfers and advance offsets. No cross-register sum is computed.
  The other mayor pages are source directories where not yet parsed.
- The separately captured Commons API register (including expired entries) has
  14,487 declarations across 977 Parliament member IDs; current snapshot
  remains separate, with an edition selector. The API does not contain every
  paper or historical HTML register entry; those editions are linked instead.
- Procurement Connections searches exact published organisation names (case,
  spacing and Ltd/Limited normalisation only) in loaded contract, party donation,
  Commons interest and ministerial/mayoral attendance or benefit records.
  Eight supplier name candidate groups in this snapshot; a Companies House
  director appointment is independently sourced and shown alongside matching
  full-name donation declarations made during the appointment. This is not
  proof the donor is the same person, nor proof of procurement influence.
  No group without a match is displayed. Award value is not money paid.
  Donations show recipient and received/accepted dates and original references.

## Important data limitations

The procurement snapshot comprises 251 active published award records in
the currently loaded windows (17–19 December 2026 notice dates); it is not all
government procurement. The index searches 77,810 funding records, 14,487
financial-interest records and 37,198 named event/benefit records, but cannot
identify employees whose affiliations are not publicly declared. Private
addresses are not copied. No employment link is inferred from a surname.
Mayoral claims, older pre-API financial interests, individual delegation costs,
and the research behind many ministerial rows still require additional extraction
and document review. The original sources and missing-data explanations remain
accessible. No completeness or findings of corruption are inferred.

### Refresh processes

Refresh the complete available Commons API including expired declarations:
```bash
python3 scripts/refresh-historical-interests.py --output apps/web/transparency/commons-interests-history.json
node scripts/build-review-index.mjs
python3 scripts/check-public.py
```
The daily data workflow refreshes this archive on Mondays and rebuilds the
connections index; failed captures do not replace the existing verified snapshot.

For a procurement backfill, use bounded source windows (1–14 days) in the
existing public records candidate workflow or locally, for example:
```bash
python3 scripts/refresh-transparency.py --contracts-only --end-date 2026-12-17 --days 7 --output data/processed/contracts-candidate
```
Review the candidate and source checksums before replacing the public
`contracts.json` snapshot; archive the previous verified version first using
`python3 scripts/archive-public-records.py`. Run the archive script again once
the new reviewed snapshot is installed, rebuild the review index and run
`check-public.py`. The supplier index reads all validated archived procurement
editions and the currently installed snapshot, deduplicating by source, OCID
and award ID. Do not claim the full historical archive from a bounded window.
New supplier officer affiliations can be added to
`scripts/supplier-affiliations.json` only with a documented appointment,
dates and original source. The match still remains a research lead.

The public-office source directory is `apps/web/transparency/role-records.json`.
Future reviewed rows should preserve person, date, item, provider, as-reported
value, funding/record type, status and source. Where a successor takes office,
add a new role entry rather than assigning historical records to that successor.
The existing PM badge refresh remains driven by the official officeholder
directory.

## Publish after verification

```bash
git status --short
git add apps/web backend scripts tests docs .github pyproject.toml README.md
git diff --cached --stat
git commit -m "Release 2.2.5: public office records and supplier connections"
git push -u origin release/v2.2.5
gh pr create --base main --head release/v2.2.5 --title "PoundLens 2.2.5" --body "Responsive profile and council layouts; historic Commons interests; regional office records; source-linked procurement candidates."
```

Review CI and merge the PR following your existing Pages deployment process.
Previous release's social studio configuration and publishing instructions
remain in [RELEASE-2.2.4.md](RELEASE-2.2.4.md); they do not require new credentials.
