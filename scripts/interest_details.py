"""Minimised public context from Parliament's published Commons interest fields.

Authoritative relationship: parentInterestId, within the same member's register.
No addresses, contact fields, arbitrary nested objects, or free-text summaries.
Selected narrative fields need human review before publishing the candidate.
"""
from datetime import date
from decimal import Decimal
import re

TEXT_FIELDS = frozenset("""
JobTitle PayerName PayerNatureOfBusiness PaymentType PaymentDescription
PaymentFrequency Frequency PaymentPeriod Period HoursDetails
UltimatePayerName UltimatePayerNatureOfBusiness DonateePaidBy DonateeType DonateeDetails
DonorName DonorCompanyName DonorStatus DonorCompanyIdentifier
Purpose Appg Description MiscellaneousInterestType CompanyName
CompanyNatureOfBusiness ShareholdingType PropertyType
""".split())
BOOL_FIELDS = frozenset("""
PaymentReceived IsPaymentDonated IsUltimatePayerDifferent UltimatePayerProtectedByConfidentiality
IsSoleBeneficiary IsUntilFurtherNotice
""".split())
DATE_FIELDS = frozenset("ReceivedDate AcceptedDate ReceivedEndDate StartDate EndDate AroseOn".split())
HOURS_FIELDS = frozenset({"HoursWorked"})
DONOR_TEXT = frozenset({"Name", "PaymentType", "PaymentDescription", "DonorStatus"})
DONOR_BOOL = frozenset({"IsPrivateIndividual", "IsSoleBeneficiary"})
LOCATION_TEXT = frozenset({"Country", "Destination"})
# Conservative filter for contact/location data embedded in a permitted text field.
# Not a substitute for a human review; never export source address fields.
PRIVATE = re.compile(r"@|https?://|www\.|\b[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}\b|"
                     r"\b(?:P\.?\s*O\.?\s*Box)\b|"
                     r"\b(?:\+44|0)\s*(?:\d[\s().-]*){9,11}\b|"
                     r"\b\d+\s+[\w .'-]{1,50}\b(?:street|road|lane|avenue|drive|close|court|way|suite|apartment|flat)\b",
                     re.I)

def public_text(value):
    if not isinstance(value, str):
        return None
    value = re.sub(r"\s+", " ", value).strip()
    # Omit rather than truncate a statement that could have a qualification.
    if not value or len(value) > 1400 or PRIVATE.search(value):
        return None
    return value

def date_value(value):
    if not isinstance(value, str):
        return None
    try:
        return date.fromisoformat(value).isoformat() if re.fullmatch(r"\d{4}-\d{2}-\d{2}", value) else None
    except ValueError:
        return None

def hours_value(value):
    if isinstance(value, bool) or value is None:
        return None
    if not re.fullmatch(r"\d{1,9}(?:\.\d{1,4})?", str(value)):
        return None
    return str(value)

def field_values(fields, text_fields=TEXT_FIELDS, bool_fields=BOOL_FIELDS, date_fields=DATE_FIELDS, hours_fields=HOURS_FIELDS):
    out = {}
    for f in fields:
        key, value = f.get("name"), f.get("value")
        if key in text_fields:
            val = public_text(value)
        elif key in bool_fields:
            val = value if type(value) is bool else None
        elif key in date_fields:
            val = date_value(value)
        elif key in hours_fields:
            val = hours_value(value)
        else:
            continue
        if val is not None:
            if key in out and out[key] != val:
                raise ValueError("Conflicting values in register field: "+key)
            out[key] = val
    if out.get("UltimatePayerProtectedByConfidentiality") is True:
        out.pop("UltimatePayerName", None)
        out.pop("UltimatePayerNatureOfBusiness", None)
    return out

def money_values(fields):
    out = []
    for f in fields:
        if f.get("name") != "Value" or f.get("type") != "Decimal" or f.get("value") in (None, ""):
            continue
        currency = (f.get("typeInfo") or {}).get("currencyCode")
        if not isinstance(currency, str) or not re.fullmatch(r"[A-Z]{3}", currency):
            # Never turn a non-currency decimal into pounds. The original entry remains linked.
            continue
        value = Decimal(str(f["value"]))
        minor = value * 100
        if not value.is_finite() or minor != minor.to_integral_value() or abs(minor) > 2**53-1:
            raise ValueError("Unrepresentable registered monetary value")
        out.append({"label": public_text(f.get("description")) or "Declared value",
                    "pence": int(minor), "currency": currency})
    return out

def groups(fields, name):
    for f in fields:
        if f.get("name") == name:
            for group in f.get("values") or []:
                if not isinstance(group, list):
                    raise ValueError("Unexpected nested register field")
                yield group

def project(r):
    # The API lists versions most recent first. Earlier versions are not
    # additional payments; never add previous versions to the current value.
    v = r["versions"][0]
    fields = v.get("fields") or []
    values = field_values(fields)
    donors = [{"fields": field_values(g, DONOR_TEXT, DONOR_BOOL, frozenset(), frozenset()),
               "money": money_values(g)} for g in groups(fields, "Donors")]
    locations = [field_values(g, LOCATION_TEXT, frozenset(), frozenset(), frozenset())
                 for g in groups(fields, "VisitLocations")]
    info = {"categoryNumber": str(r["category"].get("number") or ""),
            "parentId": r.get("parentInterestId"), "fields": values,
            "donors": donors, "locations": [loc for loc in locations if loc]}
    return {"id": r["id"], "category": r["category"]["name"],
            "published": v["publishedDate"], "registered": v["registrationDate"],
            "rectified": v["rectified"], "money": money_values(fields), "details": info}

def validate_fields(values, text_fields, bool_fields, date_fields=frozenset(), hours_fields=frozenset()):
    assert isinstance(values, dict)
    assert set(values) <= text_fields | bool_fields | date_fields | hours_fields
    for k, v in values.items():
        if k in bool_fields:
            assert type(v) is bool
        elif k in text_fields:
            assert isinstance(v, str) and public_text(v) == v
        elif k in date_fields:
            assert date_value(v) == v and v is not None
        else:
            assert hours_value(v) == v and isinstance(v, str)
    if values.get("UltimatePayerProtectedByConfidentiality") is True:
        assert "UltimatePayerName" not in values and "UltimatePayerNatureOfBusiness" not in values

def validate_money(values, schema):
    assert isinstance(values, list)
    for v in values:
        assert set(v) == ({"label", "pence", "currency"} if schema == 2 else {"label", "pence"})
        assert isinstance(v["label"], str) and v["label"]
        assert type(v["pence"]) is int and abs(v["pence"]) <= 2**53-1
        if schema == 2:
            assert re.fullmatch("[A-Z]{3}", v["currency"]) and public_text(v["label"]) == v["label"]

def validate_snapshot(d, *, include_expired=False):
    schema = d["schema"]
    assert schema in (1, 2)
    assert date_value(d["date"]) == d["date"]
    assert d["source"] == "https://interests-api.parliament.uk/api/v2/Interests?Type=Commons&ExcludeExpired=" + ("False" if include_expired else "True")
    ids = {}
    for member, rows in d["members"].items():
        assert member.isdigit() and isinstance(rows, list)
        for r in rows:
            expected = {"id","category","published","registered","rectified","money"}
            assert set(r) == (expected | {"details"} if schema == 2 else expected)
            assert type(r["id"]) is int and r["id"] > 0 and r["id"] not in ids
            ids[r["id"]] = member
            assert isinstance(r["category"], str) and r["category"]
            assert all(r[key] in (None, "") or date_value(r[key]) == r[key] for key in ("published", "registered"))
            assert type(r["rectified"]) is bool
            validate_money(r["money"], schema)
            if schema == 2:
                info = r["details"]
                assert set(info) == {"categoryNumber","parentId","fields","donors","locations"}
                assert isinstance(info["categoryNumber"], str) and re.fullmatch(r"[0-9A-Za-z(). -]{0,24}", info["categoryNumber"])
                parent = info["parentId"]
                assert parent is None or (type(parent) is int and parent > 0 and parent != r["id"])
                validate_fields(info["fields"], TEXT_FIELDS, BOOL_FIELDS, DATE_FIELDS, HOURS_FIELDS)
                assert isinstance(info["donors"], list) and isinstance(info["locations"], list)
                for donor in info["donors"]:
                    assert set(donor) == {"fields","money"}
                    validate_fields(donor["fields"], DONOR_TEXT, DONOR_BOOL)
                    validate_money(donor["money"], schema)
                for location in info["locations"]:
                    validate_fields(location, LOCATION_TEXT, frozenset())
    assert type(d["count"]) is int and 0 < len(ids) <= d["count"]
    if schema == 2:
        for member, rows in d["members"].items():
            for r in rows:
                parent = r["details"]["parentId"]
                # A parent outside the current period may be absent; never
                # match by name, and never connect another member's record.
                assert parent not in ids or ids[parent] == member
    return len(ids)
