# PoundLens 2.2.4 — compact evidence and representatives

Prepared 22 December 2026. This is an overlay of the active project and the
existing data snapshots, not a replacement Git repository. No repository,
website, Page, or X account has been remotely modified.

## Install and verify the correct version

Stop the old server first (Ctrl-C). Within the repository, check status and
back up or commit any local edits before overlaying. Do not reset or overwrite
uncommitted work unintentionally.

```sh
cd /Users/dom/gitrepo/poundlens
git status --short
git switch -c release/v2.2.4
unzip -o "$HOME/Downloads/poundlens-v2.2.4-release.zip" -d "$PWD"
cat apps/web/release.json
source .venv/bin/activate
python3 -m pip install -e .
python3 -m pip install -r requirements/warehouse.txt
python3 -m pip install pillow requests
python3 -m unittest discover -s tests/unit -b
python3 -m unittest discover -s tests/integration -b
node --test tests/web/*.test.mjs
python3 scripts/check-public.py
python3 -m http.server 8024 --bind 127.0.0.1 --directory apps/web
```

If the release branch already exists, switch to it rather than recreating it.
Use the actual downloaded filename if renamed by your browser. If the venv is
missing, create it with Python 3.12 first. Open an incognito window, use port
8024 specifically, and verify the footer says v2.2.4. From a second terminal:

```sh
curl -fsS http://127.0.0.1:8024/release.json
python3 -m pip install 'playwright>=1.50,<2'
python3 -m playwright install chromium
export POUNDLENS_BASE=http://127.0.0.1:8024/
python3 scripts/smoke-v2.py
python3 scripts/smoke-release.py
python3 scripts/smoke-v223.py
python3 scripts/smoke-v224.py
```

## Changes and evidence boundaries

- Ministerial and archived disclosures, including the historical search,
  and individual IPSA claim cards have a compact default view, a prominent
  number and amount type, clearly labelled person, purpose, published date
  or record date, and original source row. The full explanation, itemisation,
  evidence and other links remain available through a keyboard-accessible
  native disclosure. A missing component is not zero; reported totals and
  arithmetic differences are not silently corrected. Dates with unknown
  meaning remain labelled as source dates, not transaction dates.
- Government spending Search/Clear and unit buttons now use the same
  left alignment across viewports.
- Current MP representatives are joined by **official constituency geography**,
  not by a council-name guess. The May 2026 ONS ward/constituency/local
  authority lookup covers 650 constituencies and 382 councils, including
  county and district levels; the December 2026 ONS lookup also maps
  138 council areas to combined authorities. Ward splits and historical
  reorganisations mean this is a current-area lookup, not a personal
  postcode result or historical-constituency attribution. The Commons
  roster refreshes daily. Each matched current MP links to MP expenses,
  ministerial data and Parliament.
- For local civic mayors, leaders and councillors, the official services
  directory supplies direct councillor pages wherever a code is matched.
  Other areas link to the official council finder and allowance searches.
  These are evidence links, not a claim that every local mayor's name or
  expense value has been individually ingested. The added dated regional
  authority index supplies named officeholders and official expense,
  allowance-rule or accounting links; pending elections are marked
  separately. Their allowances do not appear as MP business costs.
- The PM appointment index and current Commons roster must both match
  exactly for the PM emblem. It moves to the next verified officeholder
  on the existing scheduled refresh; it does not retroactively label
  historical records. If the appointment/identity join is ambiguous,
  no PM badge is shown. A current person without published IPSA records
  opens a profile with a clear Not published status, year links,
  ministerial records and connections. This is not £0.
- Connections tell readers which disclosure named the provider, which
  party received the later donation, how many and how much was registered,
  and which dates were reported. The Electoral Commission's registered
  donor type is preserved for all indexed donors; where a separately
  verified description exists, its source is linked. Do not infer
  identity, attending the same event, influence, corruption or causation
  from name similarity. Individual donation records remain expandable.
- NoctuaNorma is the publishing brand for X; PoundLens is still the
  product and source website, and remains the Facebook/Instagram
  identity. All parties use the same visual treatment.

Official lookup sources:
- https://www.arcgis.com/home/item.html?id=e258739ea5734302905df7cfb1d6d668
- https://www.arcgis.com/home/item.html?id=9afff02281254d118b6ef8c22499a526
- https://www.data.gov.uk/dataset/a0abdb2c-f210-4f07-bb36-9ff553bf4a23/urls-to-services-provided-by-local-authorities
- https://www.gov.uk/government/ministers/prime-minister
- https://unison.org.uk/about

Each mayoral source URL and expense/account reference is stored in
`apps/web/transparency/regional-mayors.json`. These role appointments were
reviewed on 22 December 2026; refresh the regional mayor file after elections
or officeholder changes. The geography refresh script is
`scripts/refresh-council-representatives.py`; its inputs are pinned to the
dated ONS tables and must be updated when a new boundary edition is released.
Do not pretend council or regional names are real-time if a new source is
not available.

## Publish

Only proceed after the local checks pass.

```sh
git status --short
git diff --stat
git add .github apps/web assets backend scripts tests docs data/reference data/manifests README.md pyproject.toml
git diff --cached --stat
git commit -m "Release 2.2.4: compact records, council representatives and social branding"
git push -u origin release/v2.2.4
gh pr create --base main --head release/v2.2.4 --title "PoundLens 2.2.4" --body "Compact evidence cards; official council representation; current PM badge; clearer connections; channel-specific social cards."
```

Merge once CI is green (through GitHub), then run the existing deployment
workflow if required:

```sh
gh workflow run deploy.yml --ref main
gh run list --workflow deploy.yml --limit 5
curl -fsS https://neapolitanowl.github.io/poundlens/release.json
```

Keep private data, tokens, `.env`, draft queues and generated local
credentials out of Git. A private source repository cannot make the
JavaScript/data sent to public browsers secret. Check hosting settings
before switching visibility; the previous release's hosting and repository
guide remains applicable.

## Social studio

Install local dependencies in the venv:

```sh
python3 -m pip install pillow requests
python3 scripts/social-studio.py draft --mode mix
python3 scripts/social-studio.py draft --person "Andy Burnham" --kind ministerial --year 2026 --mode new
python3 scripts/social-studio.py draft --person "Boris Johnson" --year 2016 --mode mix
python3 scripts/social-studio.py draft --person "Lisa Nandy" --kind benefits --mode old
# Use the local verified data before deployment, if needed:
python3 scripts/social-studio.py draft --local apps/web/transparency/social-records.json --person "Andy Burnham" --year 2026 --kind ministerial
open "$HOME/Library/Application Support/PoundLens/social"
```

The draft folder contains:
- `x-card-1080.jpg`: NoctuaNorma monochrome wordmark, matte obsidian/carbon
  surfaces, brushed gold amount/accent, warm ivory text. Space Grotesk,
  Inter and JetBrains Mono are bundled under their OFL licences.
- `card-1080.jpg`: green PoundLens Facebook artwork.
- `card-1350.jpg`: PoundLens Instagram artwork.
- `x.txt`, `caption.txt`, `post.json`: platform copy and source record.

Read the original source, actual date, record status and image before
approving. No automatic allegation of waste, private use or conflict of
interest is made. Approvals now include the X-specific image; pre-2.2.4
drafts cannot publish using stale approvals.

```sh
python3 scripts/social-studio.py approve ID
# The following commands require your own approved account access.
export META_PAGE_ID=61597697770186
# Set META_PAGE_TOKEN and X_USER_TOKEN securely from your local secret store.
python3 scripts/social-studio.py publish ID --platform facebook x
# Run whenever desired, with a random delay up to an hour:
python3 scripts/social-studio.py publish --platform facebook x --delay 3600
```

- Facebook destination: https://www.facebook.com/profile.php?id=61597697770186
  . Use a Page access token, not a personal profile token. The script
  validates the token's `/me` identity against the configured PoundLens ID.
  If Meta supplies a different API Page ID for this public profile, verify
  that mapping before updating the constant. It will not publish to a
  different Page by guessing.
- X destination: https://x.com/noctuanorma . Use an authorised user-context
  token permitting identity read, media upload and post write. The script
  checks `/2/users/me` returns `noctuanorma` before uploading.
- Instagram remains optional. Use a professional account and the proper
  Instagram publishing API token, account ID, and publicly accessible
  HTTPS image URL as explained in `docs/RELEASE-2.2.3.md`. No Instagram
  destination identity has been supplied or configured.

Developer permissions, pricing, and token expiry are platform-dependent;
no real API posting has been attempted. Drafts never publish automatically.
After a failed publishing attempt, check the platform manually before
clearing that draft's attempt state. Do not blindly retry a lost response.
