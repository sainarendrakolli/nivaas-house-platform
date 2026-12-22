"""Per-group attribute schemas for Provider.attributes (JSON).

Each field: (key, label, type, required). Types: str, int, list (list of short strings).
Adding a field here needs no migration; the frontend renders the form from GET /provider-categories/.
"""

from rest_framework import serializers

SCHEMAS = {
    "developer": [
        ("rera_no", "RERA registration no.", "str", False),
        ("price_band", "Typical price band", "str", False),
        ("specialities", "Specialities", "list", True),
        ("projects_count", "Projects delivered", "int", False),
    ],
    "interior": [
        ("style", "Design style", "str", True),
        ("price_from", "Starting price (₹/sq ft)", "int", False),
        ("consultation_fee", "Consultation fee (₹, 0 = free)", "int", False),
        ("services", "Services", "list", False),
    ],
    "land": [
        ("seller_kind", "You are a", "str", False),
        ("licence_no", "Agent / RERA licence no.", "str", False),
    ],
    "worker": [
        ("daily_rate", "Daily rate (₹)", "int", True),
        ("languages", "Languages", "list", True),
    ],
    "shop": [
        ("dealer_brands", "Brands / dealership", "str", True),
        ("delivery_time", "Delivery time", "str", False),
    ],
    "organization": [
        ("sector", "Sector", "str", True),
        ("gst_no", "GST number", "str", False),
    ],
}


def schema_json(group):
    return [{"key": k, "label": l, "type": t, "required": r} for k, l, t, r in SCHEMAS.get(group, [])]


def clean_attributes(group, data, *, strict=False):
    """Coerce known keys, drop unknown ones. strict=True also enforces required fields."""
    if data is None:
        data = {}
    if not isinstance(data, dict):
        raise serializers.ValidationError("attributes must be an object.")
    out, errors = {}, {}
    for key, label, typ, required in SCHEMAS.get(group, []):
        val = data.get(key)
        if val in (None, "", []):
            if strict and required:
                errors[key] = f"{label} is required."
            continue
        try:
            if typ == "int":
                val = int(val)
                if val < 0:
                    raise ValueError
            elif typ == "list":
                if isinstance(val, str):
                    val = [v.strip() for v in val.split(",")]
                val = [str(v).strip()[:60] for v in val if str(v).strip()][:20]
            else:
                val = str(val).strip()[:200]
        except (TypeError, ValueError):
            errors[key] = f"{label} is not valid."
            continue
        out[key] = val
    if errors:
        raise serializers.ValidationError(errors)
    return out
