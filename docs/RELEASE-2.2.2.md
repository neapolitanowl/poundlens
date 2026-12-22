# PoundLens 2.2.2 — release, hosting and public communications

## Install on your existing Mac checkout

This ZIP is an overlay, not a new repository. Existing official data, Git
history, environment, and source files not present in the ZIP are preserved.
Do not replace or delete the repository directory.

```sh
cd /Users/dom/gitrepo/poundlens
git status --short
git switch -c release/v2.2.2
unzip -o ~/Downloads/poundlens-v2.2.2-release.zip -d "$PWD"
python3 -m pip install -e .
python3 -m pip install --only-binary=:all: -r requirements/warehouse.txt
node scripts/build-review-index.mjs
python3 -m unittest discover -s tests/unit -b
python3 -m unittest discover -s tests/integration -b
node --test tests/web/*.test.mjs
python3 scripts/verify-expanded.py
python3 scripts/check-public.py
```

If the branch already exists, use `git switch release/v2.2.2`. Commit or back
up work before applying the ZIP if `git status` shows uncommitted changes.
The editable package installation fixes `ModuleNotFoundError: poundlens`; or
use `PYTHONPATH=backend/src python3 -m unittest discover -s tests/unit`.
Use the existing warehouse requirements if integration tests lack DuckDB.
The release is cumulative over the published GitHub 2.1.1 main branch and the local 2.2.1 overlay. The review builder reads all existing modern claim arrays and historical
`claims-NN.json` partitions. It retains all qualifying ministerial rows
and makes a representative IPSA home-page sample rather than transferring
huge claim indexes to every homepage visitor.

```sh
python3 -m http.server 8011 --bind 127.0.0.1 --directory apps/web
```

In another terminal:

```sh
cd /Users/dom/gitrepo/poundlens
python3 -m pip install 'playwright>=1.50,<2'
python3 -m playwright install chromium
POUNDLENS_BASE=http://127.0.0.1:8011/ python3 scripts/smoke-release.py
```

Confirm the main search shows Andy Burnham for 2026–27, with no IPSA amount
if none exists, historical year links and separate ministerial records.
The two original IPSA claim files were independently downloaded and matched
to the repository SHA-256 values on 22 December 2026: 59,503 rows in
2025–26, 11,333 in 2026–27, zero rows for ID 1427 in both. The Parliament API
returned all 650 current Commons members, including Burnham as Makerfield
MP starting 18 June 2026. Before then he was an MP for Leigh until 2017.
His 2017–18 IPSA figures relate to the prior parliamentary service period;
local mayoral costs and departmental/prime-ministerial travel are separate. The directory now includes source-linked GMCA remuneration and rounded expense columns for Burnham's 2017–18 to 2025–26 years, including clearly marked draft or unaudited accounts. This is not an itemised mayoral expense register and the rounded £0 values are not exact zero.
Do not interpret a missing figure as £0. The independent roster captures
current Commons membership; archive identities and ministerial disclosures
cover historical records that have been loaded, not an exhaustive list of
all UK councillors, peers or politicians since 2010.

Sources:
- https://members.parliament.uk/member/1427/career
- https://www.theipsa.org.uk/mp-staffing-business-costs/your-mp/andy-burnham/1427
- https://www.theipsa.org.uk/api/download?type=individualBusinessCosts&year=25_26
- https://www.theipsa.org.uk/api/download?type=individualBusinessCosts&year=26_27

The council figures come from English annual outturns. Employees are staff
costs (not solely wages); service income is gross receipts as recorded, and
net credit is not free cash. Parking penalties are only the explicitly
identified on-street PCN amount. Funding requirements, grant categories,
service income and reserve transfers overlap or differ in definition; don't
add them into a fake total. Closing reserves and allocation of particular
tax or penalty payments require separate accounts. Devolved and historical
sources with incomplete ingestion remain linked.

Spending spotlight uses a common activity classifier across reviewed and
archive ministerial travel, including previous years. The source's amount,
scope and caveats are retained. A sports trip can be official work. A gift
received is not necessarily publicly funded, and an IPSA accommodation or
office TV licence claim is not evidence of personal use. In the full release, the classifier scanned 274,967 matching, positive, published paid IPSA claim lines across all available financial years; only a diverse sample is placed on the home page. These are categories of public costs (including office and legitimate business expenses), not findings of private use. The current
archive index contains 40,312 parsed rows (including meetings) and links to
unparsed original documents for additional coverage.

Connections searches 77,810 eligible donation records and exact named
providers or meeting parties in the archive, yielding 232 candidate
event records at release capture. Dates, recipient party, reference and
amount are taken from different official registers. Exact names are
research leads: they do not prove identity, personal contact, party
membership, influence, wrongdoing, or that a minister received a donation.

## Publish today

After local checks pass, review the diff, stage only intended changes, and
push the branch:

```sh
git status --short
git diff --stat
git add .github apps/web scripts tests docs README.md
git diff --cached --stat
git commit -m "Release 2.2.2: spending spotlight and source-linked review"
git push -u origin release/v2.2.2
```

Open a pull request to main. Require CI checks before merging, then run
the existing Deploy workflow (if automatic deployment is not configured).
Verify the public site in an incognito window. No GitHub visibility or DNS
change is included in the ZIP. Recheck the site, analytics and donate link
before sending the launch post. Keep the previous tag/commit for rollback.

## Protect the project without breaking the website

The existing repository is public and currently uses GNU AGPL v3. A public
repo can be cloned; you cannot retroactively withdraw licences already
granted for old copies. If another contributor owns part of the code,
ensure you have the necessary rights before changing its licence. UK open
government and Parliament data keep their own licences and attribution.
You may protect your own name, branding and original assets independently,
subject to their licences and applicable rights. Obtain legal advice for
relicensing or a trademark. No licence was changed here.

**Do not change visibility before hosting is ready.** GitHub Free unpublishes
a Pages website when its public repo becomes private. GitHub Pro supports
public Pages sites built from private personal repos. Previously public
forks are detached, not made private. Public HTML, JavaScript and JSON still
have to be downloadable by browsers; there is no technical way to make a
public static website uncopyable. A private repo protects server-side
development, future source history and unpublished assets, not public data.

Option A — simplest, preserve existing website URL: upgrade the personal
GitHub account to Pro (check the current price at GitHub), confirm private
repo Pages eligibility, back up, then Settings > General > Danger Zone >
Change repository visibility > Private. Confirm Pages remains available and
public, test the deploy, and watch certificate/DNS settings. Configure
branch protection, require review/checks, enable two-factor authentication,
rotate leaked credentials, and keep tokens in Actions secrets or Keychain.

Option B — free alternative: use Cloudflare Pages and a free
`<project>.pages.dev` subdomain, e.g. poundlens.pages.dev if available (not
reserved or checked). It can deploy from a private GitHub repository. Free
Pages limits are 20,000 files and 25 MiB per asset. The compact release checked at 3,391 static assets (about 248 MiB in total), below the per-site count and per-file limits. The fully generated publication has 13,819 record-specific preview cards plus pages and will exceed the free file cap. Full per-record share
image generation may exceed these limits. A compact output retains raw
official records and normal direct share links, omitting individual
generated preview cards. Test this before migration.

```sh
python3 scripts/check-public.py
python3 scripts/prepare-static-host.py --site apps/web \
  --output /tmp/poundlens-cloudflare --base https://YOUR-PROJECT.pages.dev/
```

In Cloudflare, Workers & Pages > Create application > Pages, choose Direct
Upload to test this folder or a Git-connected project with a build command
that validates and stages the compact assets. Do not upload the repository
root. A Git-connected build can run the review builder and prepare-static-host
with `--output public-build`, then use `public-build` as output. First verify
all pages, source links, sharing, search and cookie analytics on the new URL.
If maintaining your old GitHub Pages URL is essential, choose option A or
arrange redirects before taking the existing repo private. A free subdomain
is not a free registered .co.uk/.com domain. Most registered domains have
renewal costs; check current availability and renewal prices. No name was
registered, no host configured, and no DNS changed.

Official docs:
- https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/setting-repository-visibility
- https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages
- https://developers.cloudflare.com/pages/platform/limits/
- https://developers.cloudflare.com/pages/get-started/git-integration/
- https://developers.cloudflare.com/pages/configuration/custom-domains/

## Create the social presence

Use the same display name PoundLens on X, Instagram and Facebook. Try
@PoundLens first, then @PoundLensUK or @PoundLensData if needed. Availability
is not confirmed. Use the same icon (favicon.png), site URL, branding and
two-factor authentication. Use a dedicated project email. Facebook: create
a Page, not a second personal profile; category Website or News & Media
Website where offered. Instagram: professional Creator/Business account.
X: create a project account. Connect through Meta Business Suite for
Facebook and Instagram; schedule posts or configure official APIs.
Do not hand credentials to scrapers or automate browser logins.

Bio: **Follow the public pound. Independent UK public spending, MP expenses,
ministerial disclosures, council finances and political donations. Official
sources. No party affiliation. Free to access.**

Short bio (X): **Independent UK public spending data. MP expenses, council
accounts, ministerial disclosures & political funding. Official sources.
Free. No party affiliation.**

Launch post (publish only after deployment is verified):

> PoundLens has just received a major update.
>
> You can now explore how councils receive and spend public money, search
> the current and historical records of MPs and ministers, and follow
> published links between government disclosures and political donations.
>
> The new Spending Spotlight highlights reported public costs for activities
> such as sporting events, accommodation and parking, with the published
> purpose, dates, funding and original official sources. Missing data is
> not presented as £0, and a possible name match is not presented as proof
> of a relationship or wrongdoing.
>
> The purpose is simple: make publicly available data easier for everyone to
> understand, regardless of political affiliation. Free to use. No party
> affiliation. No paywall.
>
> Explore: https://neapolitanowl.github.io/poundlens/
>
> If you find PoundLens useful, please share it. Voluntary support helps
> maintain the project: https://buymeacoffee.com/poundlens

## Laptop social automation

The social studio reads the website's live source-grounded spotlight
index, chooses recent, older or mixed records, avoids duplicate drafts,
renders 1080x1080 and 1080x1350 JPEGs, and writes platform-ready captions.
Unreconciled, approximate, missing and repaid amounts are excluded from
automatic suggestions. It doesn't amplify unverified name matches,
allegations, inferred private expenditure or engagement-bait. No actual
posts are generated from political party preference or targeted at voters.

```sh
python3 -m pip install 'Pillow>=11,<14' 'requests>=2.32,<3'
python3 scripts/social-studio.py draft --mode mix
# For local preview instead of the deployed website:
python3 scripts/social-studio.py draft --local apps/web/transparency/spotlight.json --mode new
```

Open the folder printed by the command (outside Git by default:
`~/Library/Application Support/PoundLens/social`). Read the original source,
check the image and both captions; if necessary, edit captions/image first.
Approve the specific hexadecimal folder name:

```sh
python3 scripts/social-studio.py approve ID
```

Approval is tied to the caption and image hashes. Editing after approval
invalidates it. Reapprove only after reading the source. The queue never
publishes unapproved drafts, never retries uncertain API responses, and
does not post more than once per platform per London calendar day. Check the
post and manually reconcile any `manual-review` status before retrying.
Store credentials in macOS Keychain or a private environment (not this
repository, not a public file, not a screenshot). The publish commands
require a configured developer app/account:
- Facebook: a page ID and page access token with required Pages permissions;
  environmental variables `META_PAGE_ID`, `META_PAGE_TOKEN`.
- Instagram: professional account/Instagram Login app, appropriate permissions,
  user access token and user ID: `IG_USER_TOKEN`, `IG_USER_ID`. Upload the
  approved JPEG to a public HTTPS asset host with path
  `ID/card-1350.jpg`; set `SOCIAL_IMAGE_BASE` to the host base. The script
  checks that the hosted bytes match the approved file before submitting.
- X: an authorised user-context access token with posting and media upload
  permissions, `X_USER_TOKEN`. API credits may cost money; set a spending
  cap in the developer console. App-only bearer tokens cannot publish on
  behalf of the account.

Meta API version defaults to v27.0 at this release; set
`META_GRAPH_VERSION` to the supported version in your app. Token expiry,
permissions, app review, rate limits and billing are platform-specific.
Official docs:
https://developers.facebook.com/docs/graph-api/reference/page/photos/
https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login/
https://docs.x.com/x-api/getting-started/pricing
https://docs.x.com/xdks/typescript/reference/clients/media

```sh
# Publish one approved item to a single account first:
python3 scripts/social-studio.py publish ID --platform facebook
# Publish the next approved item after a randomly selected delay of 0–3600s:
python3 scripts/social-studio.py publish --platform facebook instagram x --delay 3600
```

For unattended daily execution, create a macOS LaunchAgent or use a cron
job with full paths to your virtualenv Python and script, export credentials
from Keychain within a private wrapper, and run the second command once
each day while the Mac is awake. For example, create the private wrapper
outside your repo. First put the tokens in Keychain Access as password
items, with names matching the services used below. Substitute your own
numeric Page ID and, if desired, configure Instagram and X separately.

```sh
#!/bin/bash
set -eu
cd /Users/dom/gitrepo/poundlens
export META_PAGE_ID=YOUR_NUMERIC_PAGE_ID
export META_PAGE_TOKEN="$(security find-generic-password -s PoundLens-Facebook -w)"
.venv/bin/python scripts/social-studio.py publish --platform facebook --delay 3600
```

Save it as `~/Library/Application Support/PoundLens/run-social.sh`, set
`chmod 700`, and open `crontab -e` to schedule the private wrapper at 12:00
local time (the random delay is applied internally):

```
0 12 * * * /bin/bash "/Users/dom/Library/Application Support/PoundLens/run-social.sh" >> "/Users/dom/Library/Application Support/PoundLens/social-run.log" 2>&1
```

The Mac must be awake, unlocked if Keychain needs access, and connected.
A separate scheduled draft command can prepare the editorial queue. Add
Instagram and X to the wrapper only after their first successful manual
API post. Unapproved posts will never be published. Do not schedule more frequent publishing
until you have verified one post per platform. Generating drafts can be
scheduled separately without credentials. These commands are provided,
but no account was created, no API token configured, and the live posting
endpoints have not been tested. A platform's feed-ranking algorithm is not
publicly guaranteed; test readable, relevant formats, review real engagement
and retain sources rather than chasing unsupported hacks.
