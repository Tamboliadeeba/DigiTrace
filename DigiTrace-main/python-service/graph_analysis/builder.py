"""Builds the directed transaction network from validated records.

Node = bank account. Edge = ONE transaction (source -> target).
A MultiDiGraph is used so repeated transfers between the same two accounts
stay as separate edges, each keyed by its transaction_id.
"""
import math
from datetime import datetime

import networkx as nx
import pandas as pd

COLUMNS = ["transaction_id", "from_account", "to_account", "amount", "timestamp"]


class GraphDataError(ValueError):
    """Input records cannot be turned into a trustworthy graph."""


def _clean_id(value, field, row):
    if not isinstance(value, str) or not value.strip():
        raise GraphDataError(f"Row {row}: {field} is missing")
    return value.strip()


def to_frame(transactions):
    """Validate records and return them as a DataFrame (input is not modified)."""
    if not isinstance(transactions, list) or not transactions:
        raise GraphDataError("transactions must be a non-empty list")

    rows, seen = [], set()
    for index, record in enumerate(transactions, start=1):
        if not isinstance(record, dict):
            raise GraphDataError(f"Row {index}: transaction must be an object")
        txn_id = _clean_id(record.get("transaction_id"), "transaction_id", index)
        if txn_id in seen:
            raise GraphDataError(f"Row {index}: duplicate transaction_id {txn_id}")
        seen.add(txn_id)

        amount = record.get("amount")
        if (isinstance(amount, bool) or not isinstance(amount, (int, float))
                or not math.isfinite(amount) or amount < 0):
            raise GraphDataError(f"Row {index}: amount must be a non-negative number")

        timestamp = record.get("timestamp")
        try:
            parsed = datetime.fromisoformat(timestamp.replace("Z", "+00:00"))
        except (AttributeError, ValueError):
            raise GraphDataError(f"Row {index}: timestamp must be ISO 8601") from None
        if parsed.tzinfo is None:
            raise GraphDataError(f"Row {index}: timestamp must include a UTC offset")

        rows.append((
            txn_id,
            _clean_id(record.get("from_account"), "from_account", index),
            _clean_id(record.get("to_account"), "to_account", index),
            float(amount),
            timestamp,
            parsed.timestamp(),
        ))
    return pd.DataFrame(rows, columns=COLUMNS + ["epoch"])


def build_graph(frame):
    """MultiDiGraph with one edge per transaction."""
    graph = nx.MultiDiGraph()
    for row in frame.itertuples(index=False):
        graph.add_edge(
            row.from_account, row.to_account, key=row.transaction_id,
            amount=row.amount, timestamp=row.timestamp, epoch=row.epoch,
        )
    return graph
