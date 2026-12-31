"""Train a model:  python -m app.ml.train --version v1 --synthetic
                   python -m app.ml.train --version v2 --input history.csv
"""
import argparse
import csv
from datetime import datetime, timezone

from app.config import model_dir
from app.ml import model
from app.ml.features import build_features
from app.ml.synthetic import generate
from app.utils.validators import validate_request


def read_csv(paths):
    """Reads files in the dataset upload format and checks them the same way."""
    rows = []
    for number, path in enumerate(paths):
        with open(path, newline="", encoding="utf-8-sig") as handle:
            part = [{k.strip().lower(): (v or "").strip() for k, v in row.items() if k} for row in csv.DictReader(handle)]
        for row in part:
            row["amount"] = float(row["amount"])
        validate_request({"datasetId": "DS001", "transactions": part})
        # IDs only have to be unique inside one file.
        rows.extend({**row, "transaction_id": f"{number}-{row['transaction_id']}"[:100]} for row in part)
    return rows


def evaluate(bundle, seed):
    """Precision and recall on a separate synthetic set. Not a measure of real-world performance."""
    transactions, mules = generate(seed)
    features = build_features(transactions)
    features = features[features["transaction_count"] >= model.MIN_TRANSACTIONS]
    flagged = set(features.index[model.score(bundle, features) >= 40])
    found = len(flagged & mules)
    return {
        "precision": round(found / len(flagged), 4) if flagged else None,
        "recall": round(found / len(mules & set(features.index)), 4),
        "evaluatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "evaluationData": "synthetic",
        "flagged": len(flagged),
        "accounts": len(features),
        "threshold": 40,
    }


def main(argv=None):
    parser = argparse.ArgumentParser(description="Train the anomaly detection model.")
    parser.add_argument("--version", required=True)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--synthetic", action="store_true", help="made-up data (demonstration only)")
    source.add_argument("--input", nargs="+", help="CSV files of past transactions")
    args = parser.parse_args(argv)

    if args.synthetic:
        transactions, name = generate(seed=1)[0], "synthetic"
    else:
        transactions, name = read_csv(args.input), "csv"
    bundle = model.train(build_features(transactions), args.version, name)
    # Metrics are only measured for the synthetic model: CSV files carry no labels.
    if args.synthetic:
        bundle["metrics"] = evaluate(bundle, seed=2)
    path = model.save(bundle, model_dir())
    print(f"Saved {path}: trained on {bundle['trainingAccounts']} accounts.")
    print(f"Synthetic evaluation: {bundle['metrics']}" if bundle["metrics"] else "No labelled data, so no precision or recall.")
    print("Restart the analysis service to use it.")


if __name__ == "__main__":
    main()
