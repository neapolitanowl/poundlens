# Editorial policy and review workflow

PoundLens is a public information project for everyone, independent of parties. Apply the same evidence and selection rules across all political affiliations. Do not describe coverage as exhaustive, or lack of a published case as proof of innocence or wrongdoing.

## Evidence types

- Official spending record: source, publication/financial year, row or claim reference, amount and scope; never infer private use or illegality from the amount alone.
- Official finding: exact body, report/date, verified person and their role, outcome, subsequent correction or appeal and response where available. An investigation or complaint is not a finding. A parliamentary standards finding is not a criminal conviction.
- Statement and documented subsequent conduct: verify the exact original words, date, context and speaker, link the original record and the separate evidence, explain why they are being compared without assigning motives. Include corrections, relevant exceptions and responses. Never label a person dishonest solely on the basis of a news headline.
- External news search: searches run on a third-party site. Results are dynamic and unreviewed; distinguish these from the curated registry. Do not automatically publish news snippets, screenshots, allegations, or AI summaries.
- Related people: only link a person whose role is established by a source; list their distinct role and outcome. Do not treat association as evidence of misconduct.

## Adding a case

Use the member's verified Parliament ID, not a matching surname. Review the official source and any later rulings, obtain or link relevant responses, and verify all cross-links. Use the registry in `apps/web/editorial.mjs` and existing IPSA evidence in `apps/web/evidence.mjs`. For quotes use only the minimum necessary words, verify permitted reuse and provide sufficient acknowledgement. A public post is not automatically free to reproduce; don't add screenshots if rights or context are uncertain. Keep dates and both source links. Include exonerations and corrected outcomes where applicable.

Require human editorial review, independent cross-checking, a PR and passing tests. If a person's identity, outcome or context is uncertain, withhold the item. Keep the correction history in Git, taking care not to perpetuate private or unlawfully published information.

## Corrections and privacy

Accept ordinary source/data corrections via GitHub issues, but use a dedicated private project channel for complaints about identifiable people, privacy, or sensitive information. Acknowledge and review promptly; consider temporary removal, correct inaccurate records, and offer an appropriate right of reply. Do not invite private data in public issues. Avoid republishing staff names, personal addresses, private narratives, sensitive information or travel endpoints unless a separate, documented necessity and legal basis have been established.

Read the current UK legal framework and take qualified advice when needed: [Defamation Act 2013](https://www.legislation.gov.uk/ukpga/2013/26/contents), [copyright exceptions](https://www.gov.uk/guidance/exceptions-to-copyright), and [ICO journalism guidance](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/journalism/). Legal disclaimers do not prevent liability. Review whether your processing requires additional privacy notices, record-keeping or regulatory registration.
