"""Transaction statistics, calculated from the dataset's records."""
import pandas as pd

TOP = 10


def summarise(transactions):
    frame = pd.DataFrame(transactions)
    amounts = frame["amount"].astype(float)
    frame["amount"] = amounts
    times = pd.to_datetime(frame["timestamp"], format="ISO8601", utc=True)

    def top(column):
        grouped = frame.groupby(column)["amount"].agg(["count", "sum"])
        grouped = grouped.sort_values(["sum", "count"], ascending=False).head(TOP)
        return [(account, int(r["count"]), float(r["sum"])) for account, r in grouped.iterrows()]

    pairs = frame.groupby(["from_account", "to_account"])["amount"].agg(["count", "sum"])
    both = set(frame["from_account"]) & set(frame["to_account"])
    return {
        "count": int(len(frame)),
        "total": float(amounts.sum()),
        "average": float(amounts.mean()),
        "maximum": float(amounts.max()),
        "minimum": float(amounts.min()),
        "accounts": int(len(set(frame["from_account"]) | set(frame["to_account"]))),
        "first": frame["timestamp"].iloc[times.argmin()],
        "last": frame["timestamp"].iloc[times.argmax()],
        "senders": top("from_account"),
        "receivers": top("to_account"),
        "pairs": [(a, b, int(r["count"]), float(r["sum"])) for (a, b), r in
                  pairs.sort_values(["sum", "count"], ascending=False).head(TOP).iterrows()],
        "repeatedPairs": int((pairs["count"] > 1).sum()),
        "passThrough": len(both),
        "selfTransfers": int((frame["from_account"] == frame["to_account"]).sum()),
    }
