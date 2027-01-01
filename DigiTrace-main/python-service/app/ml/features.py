"""Account features from one dataset.

"Spike" features compare a transaction or day only with what came before it.
The other features describe the whole period of the dataset.
"""
from bisect import insort
from collections import Counter, deque
from datetime import datetime

import numpy as np
import pandas as pd

INDIA_OFFSET = 5.5 * 3600
PASS_WINDOW = 3600      # seconds in which received money counts as quickly forwarded
SPLIT_WINDOW = 600      # seconds for counting different receivers
MIN_PRIOR_AMOUNTS = 3
MIN_PRIOR_DAYS = 2

# name: purpose
FEATURES = {
    "incoming_count": "Transactions received",
    "outgoing_count": "Transactions sent",
    "total_in": "Money received (rupees)",
    "total_out": "Money sent (rupees)",
    "average_amount": "Typical transaction size",
    "max_amount": "Largest transaction",
    "min_amount": "Smallest transaction",
    "unique_counterparties": "Different accounts dealt with",
    "unique_senders": "Different accounts paying in",
    "unique_receivers": "Different accounts paid",
    "transaction_count": "Total account activity",
    "duration_hours": "Time from first to last transaction",
    "transactions_per_active_day": "Frequency on days with activity",
    "max_transactions_in_hour": "Busiest one-hour burst",
    "night_ratio": "Share of activity from 00:00 to 05:00 India time",
    "out_in_ratio": "Money sent divided by money received, capped at 10",
    "flow_balance": "1 when money in and out are equal, 0 when one-sided",
    "rapid_forward_ratio": "Share of received money sent on within one hour",
    "max_receivers_10min": "Most different receivers within ten minutes",
    "amount_spike": "Largest amount compared with the median of earlier amounts",
    "activity_spike": "Busiest day compared with the average of earlier active days",
    "volume_spike": "Highest daily value compared with the average of earlier active days",
}


def _spikes(days):
    """days: list of (count, value) in date order."""
    count_spike = value_spike = None
    counts = values = 0
    for i, (count, value) in enumerate(days):
        if i >= MIN_PRIOR_DAYS:
            count_spike = max(count_spike or 0, count / (counts / i))
            value_spike = max(value_spike or 0, value / (values / i))
        counts += count
        values += value
    return count_spike, value_spike


def _account_features(account, events):
    """events: (time, sent, other_account, amount) for one account."""
    events.sort(key=lambda e: (e[0], e[1]))  # at the same moment, money arrives first
    incoming = outgoing = 0
    total_in = total_out = external_in = forwarded = 0.0
    senders, receivers = set(), set()
    amounts, earlier, days = [], [], {}
    amount_spike = None
    waiting = deque()  # received money not yet sent on: [time, remaining]
    hour = deque()
    split, split_counts = deque(), Counter()
    max_hour = max_split = night = count = 0

    for time, sent, other, amount, self_transfer, first_side in events:
        if sent:
            outgoing += 1
            total_out += amount
        else:
            incoming += 1
            total_in += amount
        if not self_transfer:
            if sent:
                receivers.add(other)
                while waiting and time - waiting[0][0] > PASS_WINDOW:
                    waiting.popleft()
                left = amount
                while waiting and left > 0:
                    used = min(left, waiting[0][1])
                    waiting[0][1] -= used
                    left -= used
                    forwarded += used
                    if waiting[0][1] <= 0:
                        waiting.popleft()
                split.append((time, other))
                split_counts[other] += 1
                while time - split[0][0] > SPLIT_WINDOW:
                    _, old = split.popleft()
                    split_counts[old] -= 1
                    if not split_counts[old]:
                        del split_counts[old]
                max_split = max(max_split, len(split_counts))
            else:
                senders.add(other)
                external_in += amount
                waiting.append([time, amount])
        if not first_side:  # a transfer to itself is one transaction
            continue
        count += 1
        if len(earlier) >= MIN_PRIOR_AMOUNTS:
            middle = len(earlier) // 2
            median = earlier[middle] if len(earlier) % 2 else (earlier[middle - 1] + earlier[middle]) / 2
            amount_spike = max(amount_spike or 0, amount / median)
        insort(earlier, amount)
        amounts.append(amount)
        hour.append(time)
        while time - hour[0] > 3600:
            hour.popleft()
        max_hour = max(max_hour, len(hour))
        local = time + INDIA_OFFSET
        night += (local % 86400) < 5 * 3600
        day = days.setdefault(int(local // 86400), [0, 0.0])
        day[0] += 1
        day[1] += amount

    activity_spike, volume_spike = _spikes([days[d] for d in sorted(days)])
    high = max(total_in, total_out)
    return {
        "accountId": account,
        "incoming_count": incoming,
        "outgoing_count": outgoing,
        "total_in": round(total_in, 2),
        "total_out": round(total_out, 2),
        "average_amount": round(float(np.mean(amounts)), 2),
        "max_amount": max(amounts),
        "min_amount": min(amounts),
        "unique_counterparties": len(senders | receivers),
        "unique_senders": len(senders),
        "unique_receivers": len(receivers),
        "transaction_count": count,
        "duration_hours": (events[-1][0] - events[0][0]) / 3600,
        "transactions_per_active_day": count / len(days),
        "max_transactions_in_hour": max_hour,
        "night_ratio": night / count,
        "out_in_ratio": min(total_out / total_in, 10.0) if total_in else (10.0 if total_out else 0.0),
        "flow_balance": min(total_in, total_out) / high if high else 0.0,
        "rapid_forward_ratio": min(forwarded / external_in, 1.0) if external_in else 0.0,
        "max_receivers_10min": max_split,
        # None means there is not enough earlier history to compare with.
        "amount_spike": amount_spike,
        "activity_spike": activity_spike,
        "volume_spike": volume_spike,
    }


def build_features(transactions):
    """Takes validated transactions. Returns a DataFrame with one row per account."""
    events = {}
    for t in transactions:
        time = datetime.fromisoformat(t["timestamp"]).timestamp()
        source, target, amount = t["from_account"], t["to_account"], float(t["amount"])
        same = source == target
        events.setdefault(source, []).append((time, True, target, amount, same, True))
        events.setdefault(target, []).append((time, False, source, amount, same, not same))
    rows = [_account_features(account, events[account]) for account in sorted(events)]
    return pd.DataFrame(rows).set_index("accountId")
