"""Adds model scores, reasons and rule findings to the preliminary result."""
from app.ml import model
from app.ml.explain import reasons
from app.ml.features import build_features
from app.services.rules import findings


def detect(result, transactions, bundle):
    features = build_features(transactions)
    scores = {}
    if bundle is not None:
        usable = features[features["transaction_count"] >= model.MIN_TRANSACTIONS]
        if len(usable):
            scores = dict(zip(usable.index, model.score(bundle, usable).tolist()))

    rows = features.astype(object).where(features.notna(), None).to_dict("index")
    for account in result["accounts"]:
        row = rows[account["accountId"]]
        value = scores.get(account["accountId"])
        account["riskScore"] = value
        account["riskLevel"] = None if value is None else model.risk_level(value)
        account["reasons"] = reasons(row, bundle["usual"]) if value is not None and value >= 40 else []
        account["ruleFindings"] = findings(row)
        account["features"] = {k: round(float(v), 4) if v is not None else None for k, v in row.items()}

    result["analysisType"] = "PRELIMINARY" if bundle is None else "ANOMALY_DETECTION"
    result["model"] = {"status": "UNAVAILABLE"} if bundle is None else {
        "status": "SCORED", "version": bundle["version"], "algorithm": bundle["algorithm"],
        "trainedAt": bundle["trainedAt"], "trainingData": bundle["trainingData"], "metrics": bundle["metrics"],
    }
    return result
