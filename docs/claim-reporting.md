# Claim-purpose reporting (v1.0)

## Four independent report dimensions

Every published claim line is assigned exactly one value in each dimension. Each view independently sums to the source line count and the four original signed monetary fields (claimed, paid, not paid and repaid). Never add dimensions together. Annual budget and salary figures are not added to claim line totals. Rows with no matching cost type are zero **published matching lines**, not proof that a cost was never incurred. A member with no claim file/record is unavailable, not zero.

| Dimension | Evidence and scope |
|---|---|
| Purpose | IPSA source category, explicit constituency-office wording, journey type, and selected exact structured cost/decision labels. Office work may support constituents even when explicitly labelled constituency-office evidence is absent. |
| Expense type | Cost type and residential/office category; use distinct TV and rent classes. Aggregated travel and ambiguous modes are not guessed. Rental income/adjustments and property charges are distinct from rent. |
| Payment decision | Published status and signed paid/unpaid/repaid amounts. `Partpaid` and paid records with an unpaid portion are shown as partial. |
| Personal/private context | Exact structured private/non-work expense or reason label if present; residential and family/carer costs; or a controlled personal-use wording signal. A mention or deduction is not proof of private reimbursement. |

The captured 17-year data contains 178 lines with deduction wording and 78 further lines with personal/private or non-parliamentary wording. No line was identified by the exact private-purpose structured labels used by this version. These are counts of source indications, not estimated totals for private spending. Some wording describes costs paid personally or business-only shares, and does not establish whether public money covered private use. The amount of a private portion is not reliably available. The site therefore does not claim that zero private expenditure occurred.

## Additional purpose × expense type view

Schema 2 adds the `scope` aggregate derived from the validated source codes. Its groups partition all claim lines by detailed cost type and grouped purpose (office/constituency, staff, MP travel, accommodation, family/carer, explicitly private label, other/unspecified). Line counts and all four signed money fields independently reconcile to source totals. Scope values do not infer the location or ownership of a property, claim beneficiary beyond the source classification, or the private portion of a bill. The included v1 snapshots were re-aggregated from the same previously verified claim classifications, not re-downloaded.

## Eligibility and legal findings

IPSA explains that paid claims went through its approval process, unpaid claims were refused, and repayment can have several causes. The CSV's controlled refusal reasons (where supplied) are presented separately. A refusal for insufficient evidence, a late claim, or an amount outside the funding scheme is not itself a criminal finding. No judgement of criminal legality, misconduct or absence of misconduct is inferred from an individual claim. Formal investigations and reviews are presented in a separate, curated dated evidence section for verified identities; they are not joined to individual claims or used to infer other legal breaches. This is not a comprehensive case register.

For TV licences, IPSA's 2015–16 scheme records the removal of accommodation TV-licence eligibility from **8 May 2015**. The 7 December 2026 guidance confirms office TV licences may be eligible for parliamentary work; residential or personal use is excluded under current rules. A published date can be a processing date or refer to an earlier expense. A line after the rule change therefore does not on its own establish ineligibility or wrongdoing. Do not apply a 2026 rule retrospectively. For other cost types, the applicable edition of the scheme and factual circumstances determine eligibility.

Official references:
- [IPSA publication guide and status definitions](https://www.theipsa.org.uk/a-guide-to-mps-business-costs)
- [IPSA funding scheme, including historic editions](https://www.theipsa.org.uk/publications/the-scheme)
- [2015–16 scheme, 8 May changes](https://assets.ctfassets.net/nc7h1cs4q6ic/6MFimguaEZKrdpxlHNZiGL/77bc564fc69edc24540556bfe138d520/Scheme-2015-16_No07.pdf)
- [7 December 2026 office TV licence guidance](https://www.theipsa.org.uk/news/applying-ipsas-principles-to-office-costs)
- [IPSA FOI response on personal purchases and repayment](https://www.theipsa.org.uk/freedom-of-information/rfi-202208-02)
- [Independent Compliance Officer: investigations and reviews](https://www.parliamentarycompliance.org.uk/our-investigations)

## Reproducibility and privacy

`poundlens.reports.classify` is the reviewed mapping. The build requires exact raw source checksums and compares every projected claim row (member ID, row position, claim number, date, category, cost type, status, all money fields) before accepting the classification. It stores only controlled journey and refusal labels, context flags, and group codes; raw details, short descriptions, addresses, staff personal information and journey endpoints are not republished. Unknown refusal labels link to the source instead of exposing unreviewed narrative. The verifier reaggregates every group, validates source hashes/counts, checks consistency of the type, purpose and decision with the projected claim, and reconciles all four measures. Use the original official CSV to inspect supporting wording, and report any errors via GitHub Issues.
