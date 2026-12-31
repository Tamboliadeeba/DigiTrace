import hashlib
import re
from pathlib import Path
import joblib
import pandas as pd
from sklearn.model_selection import train_test_split
from .monitor import evaluate, make_baseline, quality


def _path(model_dir, version_id):
    if not re.fullmatch(r"[A-Za-z0-9_-]{1,64}", version_id):
        raise ValueError("Invalid version id")
    return Path(model_dir) / f"{version_id}.joblib"


def load_model(model_dir, version_id, sha256):
    path = _path(model_dir, version_id)
    if hashlib.sha256(path.read_bytes()).hexdigest() != sha256:
        raise ValueError("Model file does not match its recorded checksum")
    return joblib.load(path)  # only files written by train()


def train(version_id, transactions, labels, build_features, make_estimator, model_dir, active=None):
    """labels: [{accountId, label: 0|1}]. build_features returns a DataFrame indexed by account id.
    active: the current estimator, if available, for comparison on the same test accounts."""
    path = _path(model_dir, version_id)
    if path.exists():
        raise ValueError("Version already exists")
    truth = pd.DataFrame(labels).set_index("accountId")["label"]
    if truth.index.has_duplicates or not truth.isin([0, 1]).all():
        raise ValueError("Each account needs exactly one label, 0 or 1")
    report = quality(transactions)
    if not report["rows"] or report["invalidRows"] > 0.05 * report["rows"]:
        raise ValueError("Dataset quality too low (over 5% invalid rows)")
    features = build_features(transactions)
    accounts = features.index.intersection(truth.index)
    x, y = features.loc[accounts], truth.loc[accounts].astype(int)
    if y.value_counts().reindex([0, 1], fill_value=0).min() < 10:
        raise ValueError("Need at least 10 labelled accounts of each class")
    x_train, x_test, y_train, y_test = train_test_split(x, y, test_size=0.25, stratify=y, random_state=42)
    model = make_estimator().fit(x_train, y_train)
    score = lambda m, data: m.predict_proba(data)[:, 1]
    path.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(model, path)
    return {
        "algorithm": type(model).__name__,
        "config": {k: str(v) for k, v in model.get_params().items()},
        "sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
        "trainMetrics": evaluate(y_train, score(model, x_train)),
        "testMetrics": evaluate(y_test, score(model, x_test)),
        "activeMetrics": evaluate(y_test, score(active, x_test)) if active is not None else None,
        "baseline": make_baseline(transactions),
    }
