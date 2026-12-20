"""Compare source labels with actual historical names and seats, and count service days."""
import re
import unicodedata
from datetime import date, timedelta

from .history import interval

DAY = timedelta(days=1)

# Reviewed against the IPSA CSVs, Parliament history and the official career pages.
# Only these exact IPSA labels can receive this additional review status.
# A later history must still corroborate the ID, name and seat.
REVIEWED_ALIASES = (
    (4124, "Chinyelu Onwurah", "Chi Onwurah", "Newcastle upon Tyne Central and West",
     "https://members.parliament.uk/member/4124/career",
     "https://api.parliament.uk/query/person_photo_index.html", "2026-12-19"),
    (4384, "Mike J Wood", "Mike Wood", "Kingswinford and South Staffordshire",
     "https://members.parliament.uk/member/4384/career",
     "https://api.parliament.uk/query/person_photo_index.html", "2026-12-19"),
)


def normal(value):
    value = unicodedata.normalize("NFKC", value or "").casefold()
    return "".join(c for c in value if c.isalnum())


def seat_key(value):
    return normal(re.sub(r"\s+(BC|CC)$", "", (value or "").strip(), flags=re.I))


def name_key(value):
    value = (value or "").strip()
    # Strip simple leading honorifics only. No fuzzy matching or guessed aliases.
    value = re.sub(r"^(?:(?:the|rt\.?|right|hon\.?|honourable|mr\.?|mrs\.?|ms\.?|dr\.?|sir|dame)\s+)+",
                   "", value, flags=re.I)
    return normal(value)


def name_keys(history):
    keys = set()
    for row in history["nameHistory"]:
        keys.add(name_key(row.get("nameDisplayAs")))
        listed = row.get("nameListAs") or ""
        if "," in listed:
            surname, first = listed.split(",", 1)
            keys.add(name_key(first.strip() + " " + surname.strip()))
        else:
            keys.add(name_key(listed))
    return keys - {""}


def seats(history):
    return {seat_key(row["membershipFrom"]) for row in history["houseMembershipHistory"]
            if row["house"] == 1 and row.get("membershipFrom")}


def classify(history, name, constituency):
    if history is None:
        return "missing_member", False, False
    name_ok = name_key(name) in name_keys(history)
    seat_ok = seat_key(constituency) in seats(history)
    if not name_ok and seat_ok:
        for member, alias, display, seat, _, _, _ in REVIEWED_ALIASES:
            if (history["id"] == member and name_key(name) == name_key(alias)
                    and name_key(display) in name_keys(history)
                    and seat_key(constituency) == seat_key(seat)):
                return "reviewed_alias", False, True
    return ("matched" if name_ok and seat_ok else "review_labels"), name_ok, seat_ok


def dates(start, end, floor, ceiling):
    first, last = max(start, floor), min(end or ceiling, ceiling)
    return {first + DAY * i for i in range(max(0, (last-first).days+1))}


def period(year, as_of):
    if not re.fullmatch(r"\d{4}-\d{2}", year):
        raise ValueError("Unexpected financial year")
    first, suffix = map(int, year.split("-"))
    last = first + 1
    if suffix != last % 100:
        raise ValueError("Unexpected financial year")
    return date(first, 4, 1), min(date(last, 3, 31), as_of)


def coverage(history, year, as_of):
    floor, ceiling = period(year, as_of)
    period_days = max(0, (ceiling-floor).days+1)
    if history is None:
        return period_days, None, "missing_history", None, None, None
    served = set()
    party_by_day = {}
    membership_by_day = {}
    for row in history["houseMembershipHistory"]:
        if row["house"] != 1:
            continue
        start, end = interval(row, "membershipStartDate", "membershipEndDate")
        for day in dates(start, end, floor, ceiling):
            served.add(day)
            membership_by_day.setdefault(day, set()).add(row["membershipFromId"])
    for row in history["partyHistory"]:
        start, end = interval(row, "startDate", "endDate")
        p = row["party"]
        party_id = p["id"] if p else None
        for day in dates(start, end, floor, ceiling) & served:
            party_by_day.setdefault(day, set()).add(party_id)
    distinct = set().union(*party_by_day.values())
    known = distinct - {None}
    unknown_days = sum(not party_by_day.get(day) or None in party_by_day[day] for day in served)
    ambiguous_days = sum(len(party_by_day.get(day, set())) > 1 for day in served)
    seat_overlap_days = sum(len(options) > 1 for options in membership_by_day.values())
    if not served:
        state = "no_commons_service"
    elif len(known) > 1:
        state = "multiple_parties"
    elif unknown_days or ambiguous_days:
        state = "incomplete_party_history"
    else:
        state = "single_party"
    return period_days, len(served), state, unknown_days, ambiguous_days, seat_overlap_days
