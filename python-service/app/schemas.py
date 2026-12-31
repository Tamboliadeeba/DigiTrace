"""Shapes of the internal API. Checking is done in utils/validators.py."""
from typing import Optional, TypedDict


class Transaction(TypedDict):
    transaction_id: str
    from_account: str
    to_account: str
    amount: float
    timestamp: str


class AccountSummary(TypedDict):
    transactionCount: int
    incomingCount: int
    outgoingCount: int
    totalIn: float
    totalOut: float
    totalVolume: float
    uniqueCounterparties: int
    firstTransactionAt: str
    lastTransactionAt: str
    activeDays: int
    transactionsPerActiveDay: float


class AccountResult(TypedDict):
    accountId: str
    # Always None until the Phase 09 model exists.
    riskScore: Optional[int]
    riskLevel: Optional[str]
    reasons: list[str]
    summary: AccountSummary
