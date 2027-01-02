"""Fixed checks, kept apart from the model. They never change a risk score."""


def findings(row):
    found = []

    def add(code, reason):
        found.append({"code": code, "reason": reason})

    if row["rapid_forward_ratio"] >= 0.8 and row["total_in"] >= 10000:
        add("RAPID_PASS_THROUGH", f"{row['rapid_forward_ratio']:.0%} of received money was sent on within one hour")
    if row["max_receivers_10min"] >= 3:
        add("RAPID_SPLIT", f"Money was sent to {int(row['max_receivers_10min'])} accounts within ten minutes")
    if row["unique_senders"] >= 10 and row["rapid_forward_ratio"] >= 0.5:
        add("COLLECT_AND_FORWARD", f"Money from {int(row['unique_senders'])} senders was largely forwarded quickly")
    if row["max_transactions_in_hour"] >= 10:
        add("HIGH_VELOCITY", f"{int(row['max_transactions_in_hour'])} transactions happened within one hour")
    return found
