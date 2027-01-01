"""Reasons for a flagged account, from its own values against the training data.

They show which values are unusual. They are not the forest's internal calculation.
"""
TEXT = {
    "transaction_count": ("Number of transactions", "{:.0f}"),
    "incoming_count": ("Number of incoming transactions", "{:.0f}"),
    "outgoing_count": ("Number of outgoing transactions", "{:.0f}"),
    "total_in": ("Total money received", "Rs {:,.0f}"),
    "total_out": ("Total money sent", "Rs {:,.0f}"),
    "max_amount": ("Largest transaction", "Rs {:,.0f}"),
    "unique_counterparties": ("Number of counterparties", "{:.0f}"),
    "unique_senders": ("Number of different senders", "{:.0f}"),
    "unique_receivers": ("Number of different receivers", "{:.0f}"),
    "transactions_per_active_day": ("Transactions per active day", "{:.1f}"),
    "max_transactions_in_hour": ("Transactions within one hour", "{:.0f}"),
    "night_ratio": ("Share of night-time transactions", "{:.0%}"),
    "rapid_forward_ratio": ("Share of received money sent on within an hour", "{:.0%}"),
    "max_receivers_10min": ("Receivers paid within ten minutes", "{:.0f}"),
    "amount_spike": ("Largest amount against its own earlier median (times)", "{:.1f}"),
    "activity_spike": ("Busiest day against its earlier daily average (times)", "{:.1f}"),
    "volume_spike": ("Highest daily value against its earlier average (times)", "{:.1f}"),
}
MAX_REASONS = 4


def reasons(row, usual):
    unusual = []
    for name, (label, fmt) in TEXT.items():
        value, limit = row[name], usual[name]
        if value is None or value != value or limit != limit or value <= limit or value <= 0:
            continue
        excess = (value - limit) / max(abs(limit), 0.1)
        unusual.append((excess, f"{label} is {fmt.format(value)}, above 95% of training accounts ({fmt.format(limit)})"))
    if not unusual:
        return ["The combination of behaviour values is unusual, although no single value stands out"]
    return [text for _, text in sorted(unusual, reverse=True)[:MAX_REASONS]]
