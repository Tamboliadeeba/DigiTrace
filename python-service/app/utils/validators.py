"""Request checks. They match the CSV rules in backend/src/validators/dataset.js."""
import math
import re
from datetime import date
from decimal import Decimal

DATASET_ID = re.compile(r"DS\d{3,19}")
ACCOUNT_ID = re.compile(r"[A-Za-z0-9][A-Za-z0-9._@:/-]{0,99}")
TIMESTAMP = re.compile(
    r"(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):[0-5]\d(:[0-5]\d(\.\d{1,6})?)?(Z|[+-](0\d|1[0-4]):[0-5]\d)"
)
MAX_ERRORS = 5


class InvalidRequest(ValueError):
    pass


def _is_id(value):
    return isinstance(value, str) and ACCOUNT_ID.fullmatch(value) is not None


def _is_amount(value):
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return False
    if isinstance(value, float) and not math.isfinite(value):
        return False
    return 0 < value < 10**12 and Decimal(str(value)).as_tuple().exponent >= -2


def _is_timestamp(value):
    match = TIMESTAMP.fullmatch(value) if isinstance(value, str) else None
    if not match:
        return False
    try:
        return date.fromisoformat(match.group(1)).year >= 1900
    except ValueError:  # for example 30 February
        return False


def validate_request(body):
    """Returns (datasetId, transactions). Nothing is skipped: any bad record rejects the request."""
    if not isinstance(body, dict):
        raise InvalidRequest("Send a JSON object.")
    dataset_id = body.get("datasetId")
    if not isinstance(dataset_id, str) or not DATASET_ID.fullmatch(dataset_id):
        raise InvalidRequest("datasetId is missing or invalid.")
    transactions = body.get("transactions")
    if not isinstance(transactions, list) or not transactions:
        raise InvalidRequest("transactions must be a non-empty list.")

    errors, seen = [], set()
    for number, item in enumerate(transactions, start=1):
        if not isinstance(item, dict):
            errors.append(f"Transaction {number}: must be an object")
        else:
            found = [f"{name} is missing or invalid" for name in ("transaction_id", "from_account", "to_account")
                     if not _is_id(item.get(name))]
            if not _is_amount(item.get("amount")):
                found.append("amount must be a positive number with at most 2 decimals")
            if not _is_timestamp(item.get("timestamp")):
                found.append("timestamp must be ISO 8601 with a time zone")
            key = item.get("transaction_id")
            if isinstance(key, str):
                if key in seen:
                    found.append("transaction_id is repeated")
                seen.add(key)
            if found:
                errors.append(f"Transaction {number}: {', '.join(found)}")
        if len(errors) >= MAX_ERRORS:
            break
    if errors:
        raise InvalidRequest("; ".join(errors))
    return dataset_id, transactions
