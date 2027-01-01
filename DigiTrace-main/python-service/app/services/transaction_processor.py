"""Preliminary transaction and account summaries. No risk scoring happens here.

Money is summed in whole paise (int64), so there is no floating point drift.
"""
import numpy as np
import pandas as pd

INDIA = "Asia/Kolkata"
MAX_TOTAL_PAISE = 9 * 10**18  # int64 would overflow above this


class ProcessingError(RuntimeError):
    pass


def _rupees(paise):
    return int(paise) / 100


def _iso(moment):
    return moment.isoformat().replace("+00:00", "Z")


def process(dataset_id, transactions):
    """Takes validated transactions and returns the /internal/analyze response."""
    frame = pd.DataFrame.from_records(transactions)
    paise = np.rint(frame["amount"].to_numpy(dtype=np.float64) * 100).astype(np.int64)
    if paise.astype(np.float64).sum() > MAX_TOTAL_PAISE:
        raise ProcessingError("The total amount is too large to add up.")
    frame["paise"] = paise
    frame["time"] = pd.to_datetime(frame["timestamp"], format="ISO8601", utc=True)
    local = frame["time"].dt.tz_convert(INDIA)
    frame["day"] = local.dt.strftime("%Y-%m-%d")

    # One row per account and side of each transaction.
    columns = ["transaction_id", "paise", "time", "day"]
    outgoing = frame[columns].assign(account=frame["from_account"], other=frame["to_account"], out=True)
    incoming = frame[columns].assign(account=frame["to_account"], other=frame["from_account"], out=False)
    sides = pd.concat([outgoing, incoming], ignore_index=True)
    sides["paise_in"] = np.where(sides["out"], 0, sides["paise"])
    sides["paise_out"] = np.where(sides["out"], sides["paise"], 0)
    sides["is_in"] = ~sides["out"]

    totals = sides.groupby("account", sort=True).agg(
        incoming_count=("is_in", "sum"),
        outgoing_count=("out", "sum"),
        total_in=("paise_in", "sum"),
        total_out=("paise_out", "sum"),
        first=("time", "min"),
        last=("time", "max"),
    )
    # A transfer to the same account is one transaction, and the account is not its own counterparty.
    once = sides.drop_duplicates(["account", "transaction_id"])
    totals["transactions"] = once.groupby("account").size()
    totals["active_days"] = once.groupby("account")["day"].nunique()
    others = sides[sides["account"] != sides["other"]].groupby("account")["other"].nunique()
    totals["counterparties"] = others.reindex(totals.index, fill_value=0)

    accounts = [
        {
            "accountId": row.Index,
            "riskScore": None,
            "riskLevel": None,
            "reasons": [],
            "summary": {
                "transactionCount": int(row.transactions),
                "incomingCount": int(row.incoming_count),
                "outgoingCount": int(row.outgoing_count),
                "totalIn": _rupees(row.total_in),
                "totalOut": _rupees(row.total_out),
                "totalVolume": _rupees(row.total_in + row.total_out),
                "uniqueCounterparties": int(row.counterparties),
                "firstTransactionAt": _iso(row.first),
                "lastTransactionAt": _iso(row.last),
                "activeDays": int(row.active_days),
                "transactionsPerActiveDay": round(int(row.transactions) / int(row.active_days), 2),
            },
        }
        for row in totals.itertuples()
    ]

    by_day = frame.groupby("day", sort=True)["paise"].agg(["size", "sum"])
    by_hour = np.bincount(local.dt.hour.to_numpy(), minlength=24)
    return {
        "datasetId": dataset_id,
        "analysisType": "PRELIMINARY",
        "summary": {
            "totalTransactions": len(frame),
            "totalAmount": _rupees(paise.sum()),
            "averageAmount": round(float(np.mean(paise)) / 100, 2),
            "maxAmount": _rupees(np.max(paise)),
            "minAmount": _rupees(np.min(paise)),
            "uniqueSourceAccounts": int(frame["from_account"].nunique()),
            "uniqueDestinationAccounts": int(frame["to_account"].nunique()),
            "uniqueAccounts": len(totals),
            "firstTransactionAt": _iso(frame["time"].min()),
            "lastTransactionAt": _iso(frame["time"].max()),
            "activeDays": len(by_day),
            "transactionsPerActiveDay": round(len(frame) / len(by_day), 2),
        },
        "activity": {
            "timeZone": INDIA,
            "byDay": [{"date": day, "count": int(row["size"]), "amount": _rupees(row["sum"])}
                      for day, row in by_day.iterrows()],
            "byHour": [int(count) for count in by_hour],
        },
        "accounts": accounts,
    }
