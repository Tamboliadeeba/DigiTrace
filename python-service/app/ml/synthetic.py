"""Made-up transactions with known mule accounts, for demonstration and testing only.

Ordinary customers pay each other and merchants. A few mule accounts collect money
from victims and split it onwards within minutes. Real fraud is far more varied.
"""
from datetime import datetime, timedelta, timezone

import numpy as np

IST = timezone(timedelta(hours=5, minutes=30))
START = datetime(2026, 1, 1, tzinfo=IST)
DAYS = 30


def generate(seed, customers=600, merchants=15, mules=20):
    """Returns (transactions, set of mule account ids)."""
    rng = np.random.default_rng(seed)
    rows = []
    people = [f"CUS{i:04d}" for i in range(customers)]
    shops = [f"MER{i:03d}" for i in range(merchants)]
    bad = [f"MUL{i:03d}" for i in range(mules)]

    def pay(source, target, amount, when):
        rows.append({"transaction_id": f"S{seed}T{len(rows):06d}", "from_account": str(source),
                     "to_account": str(target), "amount": round(float(max(amount, 1)), 2),
                     "timestamp": when.isoformat()})

    def moment():
        return START + timedelta(days=int(rng.integers(DAYS)), hours=int(rng.integers(7, 23)),
                                 minutes=int(rng.integers(60)), seconds=int(rng.integers(60)))

    for person in people:
        friends = rng.choice(people, size=3, replace=False)
        for _ in range(int(rng.integers(3, 25))):
            if rng.random() < 0.5:
                pay(person, rng.choice(shops), rng.lognormal(6, 0.8), moment())
            else:
                pay(person, rng.choice(friends), rng.lognormal(7, 0.9), moment())
        pay("EMPLOYER", person, rng.normal(40000, 8000), START + timedelta(days=int(rng.integers(3)), hours=10))

    for account in bad:
        for _ in range(int(rng.integers(1, 4))):  # separate bursts
            start = moment()
            total = 0.0
            for offset, victim in enumerate(rng.choice(people, size=int(rng.integers(3, 8)), replace=False)):
                amount = rng.uniform(5000, 50000)
                total += amount
                pay(victim, account, amount, start + timedelta(minutes=offset * 2))
            targets = rng.choice(people, size=int(rng.integers(2, 5)), replace=False)
            for offset, target in enumerate(targets):
                pay(account, target, total * 0.95 / len(targets), start + timedelta(minutes=20 + offset))
    return rows, set(bad)
