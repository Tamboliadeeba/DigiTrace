"""The analyze request without any web framework, so it can be tested on its own."""
import hmac
import json
import logging

from app.services.detection import detect
from app.services.transaction_processor import process
from app.utils.validators import InvalidRequest, validate_request

log = logging.getLogger("digitrace.analysis")


def authorized(header, secret):
    return bool(header) and hmac.compare_digest(header.encode(), secret.encode())


def analyze(raw_body, bundle=None):
    """Returns (status code, response dictionary)."""
    try:
        body = json.loads(raw_body)
    except (ValueError, RecursionError):
        return 400, {"error": "The request body is not valid JSON."}
    try:
        dataset_id, transactions = validate_request(body)
        return 200, detect(process(dataset_id, transactions), transactions, bundle)
    except InvalidRequest as err:
        return 400, {"error": str(err)}
    except Exception:  # details stay in the server log
        log.exception("Analysis failed")
        return 500, {"error": "Analysis failed."}
