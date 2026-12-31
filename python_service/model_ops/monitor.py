import numpy as np
import pandas as pd
from sklearn.metrics import accuracy_score, confusion_matrix, f1_score, precision_score, recall_score

COLUMNS = ["transaction_id", "from_account", "to_account", "amount", "timestamp"]


def evaluate(truth, probabilities, threshold=0.7):
    """Returns None when there are no labels. Undefined metrics are None, never zero."""
    if truth is None or len(truth) == 0:
        return None
    predicted = (np.asarray(probabilities) >= threshold).astype(int)
    number = lambda v: None if np.isnan(v) else round(float(v), 4)
    tn, fp, fn, tp = confusion_matrix(truth, predicted, labels=[0, 1]).ravel()
    return {
        "accuracy": number(accuracy_score(truth, predicted)),
        "precision": number(precision_score(truth, predicted, zero_division=np.nan)),
        "recall": number(recall_score(truth, predicted, zero_division=np.nan)),
        "f1": number(f1_score(truth, predicted, zero_division=np.nan)),
        "confusion": {"tp": int(tp), "tn": int(tn), "fp": int(fp), "fn": int(fn)},
        "samples": int(len(predicted)),
    }


def quality(transactions):
    df = pd.DataFrame(transactions).reindex(columns=COLUMNS).replace("", np.nan)
    amount = pd.to_numeric(df["amount"], errors="coerce")
    when = pd.to_datetime(df["timestamp"], errors="coerce", utc=True, format="ISO8601")
    bad = df.isna().any(axis=1) | ~(amount > 0) | when.isna()
    return {
        "rows": len(df),
        "missingValues": int(df.isna().sum().sum()),
        "invalidRows": int(bad.sum()),
        "missingAccountIds": int(df[["from_account", "to_account"]].isna().any(axis=1).sum()),
    }


def distributions(transactions):
    df = pd.DataFrame(transactions).reindex(columns=COLUMNS).dropna(subset=["from_account", "to_account"])
    df["amount"] = pd.to_numeric(df["amount"], errors="coerce")
    df = df[df.amount > 0]
    sent, received = df.groupby("from_account"), df.groupby("to_account")
    return {
        "amount": df.amount,
        "transactionsPerAccount": pd.concat([df.from_account, df.to_account]).value_counts(),
        "outgoingPerAccount": sent.amount.sum(),
        "incomingPerAccount": received.amount.sum(),
        "destinationsPerAccount": sent.to_account.nunique(),
    }


def share(values, edges):
    counts = np.bincount(np.searchsorted(edges, values, side="left"), minlength=len(edges) + 1)
    return (counts / max(len(values), 1)).tolist()


def make_baseline(transactions):
    """Run on the data the model was developed with."""
    out = {}
    for name, values in distributions(transactions).items():
        if len(values) < 30:
            continue
        edges = np.unique(np.quantile(values, np.arange(0.1, 1, 0.1))).tolist()
        out[name] = {"edges": edges, "share": share(values, edges)}
    return out


def drift(baseline, transactions):
    """Population Stability Index: under 0.1 stable, 0.1-0.25 moderate, above that drift."""
    results = []
    current = distributions(transactions)
    for name, base in (baseline or {}).items():
        values = current[name]
        row = {"feature": name, "baseline": base["share"], "current": None, "psi": None, "status": "INSUFFICIENT_DATA"}
        if len(values) >= 30:
            now = share(values, base["edges"])
            e, a = np.clip(base["share"], 1e-4, None), np.clip(now, 1e-4, None)
            psi = float(np.sum((a - e) * np.log(a / e)))
            row.update(current=now, psi=round(psi, 4),
                       status="STABLE" if psi < 0.1 else "MODERATE" if psi <= 0.25 else "DRIFT")
        results.append(row)
    return results
