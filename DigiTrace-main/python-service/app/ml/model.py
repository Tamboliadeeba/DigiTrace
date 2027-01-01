"""Isolation Forest training, saving, loading and 0-100 scoring."""
import json
import logging
import re
from datetime import datetime, timezone
from pathlib import Path

import joblib
import numpy as np
import sklearn
from sklearn.ensemble import IsolationForest

from app.ml.features import FEATURES

log = logging.getLogger("digitrace.analysis")

ALGORITHM = "IsolationForest"
MIN_TRANSACTIONS = 2        # accounts with fewer are not scored
MIN_TRAINING_ACCOUNTS = 100
VERSION = re.compile(r"[A-Za-z0-9._-]{1,50}")
# Heavy-tailed features are compressed before training.
LOG_FEATURES = [n for n in FEATURES if not n.endswith(("_ratio", "_balance"))]
# Share of training accounts below each score: the median scores 20, the top 10% reach 40, the top 2% reach 70.
QUANTILES = (0.0, 0.5, 0.9, 0.98)
SCORES = (0, 20, 40, 70, 100)


def matrix(features):
    data = features[list(FEATURES)].astype(float)
    # No earlier history means no measured change, which is a ratio of 1.
    data = data.fillna({"amount_spike": 1.0, "activity_spike": 1.0, "volume_spike": 1.0})
    data[LOG_FEATURES] = np.log1p(data[LOG_FEATURES])
    return data.to_numpy()


def train(features, version, source):
    if not VERSION.fullmatch(version):
        raise ValueError("A version may use letters, numbers, dot, dash and underscore.")
    usable = features[features["transaction_count"] >= MIN_TRANSACTIONS]
    if len(usable) < MIN_TRAINING_ACCOUNTS:
        raise ValueError(f"Training needs at least {MIN_TRAINING_ACCOUNTS} accounts with "
                         f"{MIN_TRANSACTIONS} or more transactions; found {len(usable)}.")
    data = matrix(usable)
    forest = IsolationForest(n_estimators=200, max_samples=min(256, len(data)), random_state=42).fit(data)
    raw = -forest.score_samples(data)  # larger means more unusual
    low = list(np.quantile(raw, QUANTILES))
    anchors = np.array(low + [max(raw.max(), low[-1]) + 0.02])
    for i in range(1, len(anchors)):
        anchors[i] = max(anchors[i], anchors[i - 1] + 1e-9)
    return {
        "version": version,
        "algorithm": ALGORITHM,
        "trainedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "forest": forest,
        "featureNames": list(FEATURES),
        "anchors": anchors,
        "usual": usable[list(FEATURES)].astype(float).quantile(0.95).to_dict(),
        "trainingAccounts": len(usable),
        "trainingData": source,
        "sklearnVersion": sklearn.__version__,
        "metrics": None,
    }


def score(bundle, features):
    """Returns integer scores 0-100 for the rows of features."""
    raw = -bundle["forest"].score_samples(matrix(features))
    return np.clip(np.rint(np.interp(raw, bundle["anchors"], SCORES)), 0, 100).astype(int)


def risk_level(value):
    return "HIGH" if value >= 70 else "MEDIUM" if value >= 40 else "LOW"


def save(bundle, directory, overwrite=False):
    directory = Path(directory)
    directory.mkdir(parents=True, exist_ok=True)
    path = directory / f"{bundle['version']}.joblib"
    if path.exists() and not overwrite:
        raise ValueError(f"Model {bundle['version']} already exists. Use a new version.")
    joblib.dump(bundle, path)
    info = {k: bundle[k] for k in ("version", "algorithm", "trainedAt", "trainingAccounts", "trainingData", "metrics")}
    (directory / f"{bundle['version']}.json").write_text(json.dumps(info, indent=2))
    return path


def load(directory, version=None):
    """The named model, or the most recently trained one. None if there is none.

    Only load files you created: joblib files can run code.
    """
    directory = Path(directory)
    paths = [directory / f"{version}.joblib"] if version else list(directory.glob("*.joblib"))
    found = []
    for path in paths:
        if not path.is_file():
            continue
        try:
            bundle = joblib.load(path)
            if bundle["featureNames"] != list(FEATURES):
                raise ValueError("it was trained with different features; train a new version")
            if bundle["sklearnVersion"] != sklearn.__version__:
                raise ValueError("it was saved with another scikit-learn version; train a new version")
            found.append(bundle)
        except Exception as err:
            log.warning("Model %s not loaded: %s", path.name, err)
    return max(found, key=lambda b: b["trainedAt"], default=None)
