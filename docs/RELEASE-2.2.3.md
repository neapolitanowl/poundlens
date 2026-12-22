# PoundLens 2.2.3 — final reader and evidence release

Release prepared 22 December 2026. This package is a complete overlay of the
active source and verified static snapshots, not a new Git repository.
It does not include .git, a virtualenv, credentials, generated deployment
staging directories or private processing output. It preserves the existing
Git history. Back up any local work before extracting; never force-reset.

## Install and prove which version is served

First stop the old local server with Ctrl-C. From a terminal:

```sh
cd /Users/dom/gitrepo/poundlens
git status --short
# If there are local changes, commit or back them up before continuing.
git switch -c release/v2.2.3
unzip -o "$HOME/Downloads/poundlens-v2.2.3-release.zip" -d "$PWD"
cat apps/web/release.json
# Expected version: 2.2.3
source .venv/bin/activate
python3 -m pip install -e .
python3 -m pip install -r requirements/warehouse.txt
python3 -m unittest discover -s tests/unit -b
python3 -m unittest discover -s tests/integration -b
node --test tests/web/*.test.mjs
python3 scripts/verify-expanded.py
python3 scripts/check-public.py
python3 -m http.server 8023 --bind 127.0.0.1 --directory apps/web
```

If the branch already exists, switch to it instead of creating it. If the
virtual environment is not present, create it with Python 3.12 and activate it.
Use the actual downloaded filename if your browser renamed it. Do not serve
the repository root or legacy Astro directory. In another terminal:

```sh
curl -fsS http://127.0.0.1:8023/release.json
python3 -m pip install 'playwright>=1.50,<2'
python3 -m playwright install chromium
POUNDLENS_BASE=http://127.0.0.1:8023/ python3 scripts/smoke-v2.py
POUNDLENS_BASE=http://127.0.0.1:8023/ python3 scripts/smoke-release.py
POUNDLENS_BASE=http://127.0.0.1:8023/ python3 scripts/smoke-v223.py
```

Use a fresh private browser window. Check the 2.2.3 footer and these screens:
- http://127.0.0.1:8023/ministerial.html?name=Andy+Burnham&year=2026-27
- http://127.0.0.1:8023/ministerial.html?name=Nigel+Adams&year=2022-23&q=high+ambition
- http://127.0.0.1:8023/ministerial.html?name=Keir+Starmer&year=2024-25&q=Paralympics
- http://127.0.0.1:8023/councils.html?council=E09000007&year=2025-26
- http://127.0.0.1:8023/connections.html?q=The+Spectator

## Data and interpretation

- Andy Burnham: Parliament and IPSA identify the end of his previous
  Commons service in 2017; 2017–18 is the last available earlier IPSA year.
  His mayoral role spans 2017–26. Separate mayoral account figures are
  displayed by year, with rounded amounts, original links and audit status.
  Parliament records his return as Makerfield MP on 18 June 2026; GOV.UK
  records his appointment as Prime Minister on 20 July 2026. The reviewed
  IPSA files contain no new Burnham line for the current period, not £0.
  No. 10 expenses, hospitality and meetings now appear together for the
  selected financial year, with funding type clearly distinguished.
- A separate 81-appointment official PM directory follows the GOV.UK role
  record and is refreshed by the daily workflow. Historic role-only rows
  explicitly labelled David Cameron in the original source are attributed
  to him. The previous archive, including 40,312 parsed ministerial rows,
  remains available. Historic original files from before the modern
  IPSA and ministerial CSV systems are linked, not falsely described as
  fully parsed. The Commons directory includes 650 members at capture.
  This is not a guarantee that every politician in every public office,
  every individual expense, or every unpublished invoice is present.
- Historical and reviewed ministerial records share one results list,
  year, search and spotlight count. Exact duplicate editions of the same
  source row collapse but keep links to both sources. A different amount,
  purpose, date or row is not merged simply because the titles resemble
  each other. Date is shown as DD Month YYYY; "Nil Return" becomes
  "Nothing reported", not an invented zero.
- Source-backed context for the 2024 Starmer, Timms and Neville-Rolfe trips
  distinguishes stated purpose, separate official corroboration, arithmetic
  gaps and actual missing details. RAF transport rationale, foreign currency
  rounding, identities, staff costs and investigation outcomes are not
  invented. The same explanation structure applies to other records.
  Related records are linked when source-supported; similar dates are
  search leads only. An absent investigation link is not proof none exists.
- Household comparisons focus on residential rent, council tax, utilities,
  residential TV licence and similar separately classified bills, not office
  or staffing budgets presented as household spending. Benchmarks are
  period-labelled and missing comparison data is not estimated.
- Council financing is grouped, negative zero normalised and accounting
  entries retained in a compact table. Original sources are linked.
  Funding lines cannot always be added and net credits are not spare cash.
- Connections use plain language, distinguish the original event from a
  later donation, and highlight recipient, amount and received/accepted
  dates. A name appearing in both registers is not proof of contact,
  common attendance, influence, identity, personal payment or wrongdoing.
- Dark and light themes have more distinct explanation, warning and
  hospitality panels. Icons supplement the labels. The profile's View claims
  action links to actual filtered claim rows; donor name and funding history
  links both open the same funding profile.
- Social metadata includes an actual generic image on the static site.
  Deployment creates crawler-readable static record-specific previews.
  Direct URLs containing query parameters may still show a generic card
  on static hosting. Use the Share controls for a record-specific URL.
  No platform cache refresh or live account API call was performed.

Official source links:
- https://members.parliament.uk/member/1427/career
- https://www.theipsa.org.uk/mp-staffing-business-costs/your-mp/andy-burnham/1427
- https://www.gov.uk/government/people/andy-burnham
- https://www.gov.uk/government/ministers/prime-minister
- https://www.gov.uk/government/publications/ministers-overseas-travel-and-meetings-publication-guidance
- https://www.gov.uk/government/news/pm-meeting-with-president-macron-of-france-29-august-2024
- https://www.gov.uk/government/news/disability-minister-pays-tribute-to-paralympicsgb-athletes-for-inspiring-the-next-generation-in-paris
- https://www.gov.uk/government/speeches/great8-showcase-cannes-film-festival

## Publish and verify

Only after local checks pass, in the project directory:

```sh
git status --short
git diff --stat
git add .github apps/web backend scripts tests docs data/reference data/manifests README.md pyproject.toml
git diff --cached --stat
git commit -m "Release 2.2.3: historical spending, clearer records and social previews"
git push -u origin release/v2.2.3
gh pr create --base main --head release/v2.2.3 --title "PoundLens 2.2.3" --body "Unify historical spending, clarify evidence, improve accessibility and sharing."
```

Review CI on the PR; merge only after checks pass. If you do not use
the GitHub CLI, create the PR in GitHub. After merging, run the existing
Deploy workflow manually if it did not start automatically:

```sh
gh workflow run deploy.yml --ref main
gh run list --workflow deploy.yml --limit 5
curl -fsS https://neapolitanowl.github.io/poundlens/release.json
curl -I https://neapolitanowl.github.io/poundlens/og/home.png
```

Check the URL in an incognito browser and the release marker. Re-scrape
the public Share URL at https://developers.facebook.com/tools/debug/
and https://www.linkedin.com/post-inspector/. X may cache previews for
some time; actual appearance depends on the platform.

For repository privacy, free hosting options, a consistent social profile,
Meta/X credentials, launch post and deployment safeguards, also see
[Release 2.2.2](RELEASE-2.2.2.md). Do not make the current GitHub Pages
repository private until replacement hosting or private-repo Pages
eligibility is established. The site is public; downloadable HTML/JS/data
cannot be made uncopyable. No licence, account, DNS or hosting change was made.

## Social studio: select a person, type and year

The script is already at `scripts/social-studio.py`. It reads the live
public site by default, or the local snapshot with `--local`. It writes
branded square and portrait JPEGs and separate caption files outside the
repository. The release's candidate index contains 27,074 records:
22,857 sampled IPSA lines, 2,547 government travel rows, 1,409 hospitality
rows and 261 gifts. This is an editorial selection pool, not every expense.
It uses published positive amounts and excludes missing or unreconciled
amounts, repayments and suspected connections. Declared benefits are
not described as taxpayer-funded, and no finding of conflict is invented.

```sh
cd /Users/dom/gitrepo/poundlens
source .venv/bin/activate
python3 -m pip install 'Pillow>=11,<14' 'requests>=2.32,<3'
# Randomly select from all available years:
python3 scripts/social-studio.py draft --mode mix
# Prefer recent records:
python3 scripts/social-studio.py draft --person "Andy Burnham" --kind ministerial --mode new
# Select older years:
python3 scripts/social-studio.py draft --person "Boris Johnson" --year 2016 --mode mix
# Gifts or hospitality, even in older records:
python3 scripts/social-studio.py draft --person "Lisa Nandy" --kind benefits --mode old
# Use local data before deployment:
python3 scripts/social-studio.py draft --local apps/web/transparency/social-records.json --person "Andy Burnham" --kind benefits
```

The script prints the draft folder. On a Mac open it with:

```sh
open "$HOME/Library/Application Support/PoundLens/social"
```

Read the record, official source, image and captions. Correct errors before
approving. Use the printed hexadecimal ID, not the word ID literally.

```sh
python3 scripts/social-studio.py approve ID
python3 scripts/social-studio.py publish ID --platform facebook
# Random delay up to one hour, only for approved drafts:
python3 scripts/social-studio.py publish --platform facebook instagram x --delay 3600
```

Use the official developer apps and credentials described in RELEASE-2.2.2.md.
For Instagram, an exact approved image must be accessible via public HTTPS.
Tokens must remain outside Git; API access and pricing may change. No live
publishing was exercised. The workflow does not claim to optimise a private
platform algorithm or guarantee reach; it uses consistent branding, simple
captions, original links and a conservative posting schedule. An optional
macOS LaunchAgent can run the approved queue command, using a private
wrapper which loads Keychain credentials. No posts are sent without an
explicit approval, and no accounts were created.
