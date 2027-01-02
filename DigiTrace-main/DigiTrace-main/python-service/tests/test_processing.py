import json
import unittest

from app.config import load_settings
from app.services.request_handler import analyze, authorized
from app.utils.validators import InvalidRequest, validate_request


def tx(number, source="ACC_A", target="ACC_B", amount=100, time="2026-12-20T10:35:00+05:30"):
    return {"transaction_id": f"T{number}", "from_account": source, "to_account": target,
            "amount": amount, "timestamp": time}


def run(*transactions):
    return analyze(json.dumps({"datasetId": "DS001", "transactions": list(transactions)}))


class ProcessingTests(unittest.TestCase):
    def test_dataset_and_account_summaries(self):
        status, result = run(
            tx(1, "A", "B", 20000, "2026-12-20T10:35:00+05:30"),
            tx(2, "B", "C", 15000, "2026-12-20T10:40:00+05:30"),
            tx(3, "A", "B", 0.10, "2026-12-21T00:10:00+05:30"),
            tx(4, "C", "C", 0.20, "2026-12-20T19:00:00Z"),
        )
        self.assertEqual(status, 200)
        summary = result["summary"]
        self.assertEqual(summary["totalTransactions"], 4)
        self.assertEqual(summary["totalAmount"], 35000.3)
        self.assertEqual(summary["averageAmount"], 8750.08)
        self.assertEqual((summary["maxAmount"], summary["minAmount"]), (20000, 0.1))
        self.assertEqual((summary["uniqueSourceAccounts"], summary["uniqueDestinationAccounts"],
                          summary["uniqueAccounts"]), (3, 2, 3))
        accounts = {a["accountId"]: a["summary"] for a in result["accounts"]}
        b = accounts["B"]
        self.assertEqual((b["incomingCount"], b["outgoingCount"], b["totalIn"], b["totalOut"]), (2, 1, 20000.1, 15000))
        self.assertEqual(b["uniqueCounterparties"], 2)
        self.assertEqual((b["firstTransactionAt"], b["lastTransactionAt"]),
                         ("2026-12-20T05:05:00Z", "2026-12-20T18:40:00Z"))
        c = accounts["C"]  # includes a transfer to itself
        self.assertEqual((c["transactionCount"], c["incomingCount"], c["outgoingCount"]), (2, 2, 1))
        self.assertEqual(c["uniqueCounterparties"], 1)
        self.assertEqual(result["activity"]["byDay"],
                         [{"date": "2026-12-20", "count": 2, "amount": 35000},
                          {"date": "2026-12-21", "count": 2, "amount": 0.3}])
        self.assertEqual(sum(result["activity"]["byHour"]), 4)
        self.assertEqual(result["activity"]["byHour"][10], 2)

    def test_no_risk_scores_are_made_up(self):
        for account in run(tx(1))[1]["accounts"]:
            self.assertEqual((account["riskScore"], account["riskLevel"], account["reasons"]), (None, None, []))

    def test_rejects_invalid_records(self):
        changes = [{"amount": v} for v in (0, -1, "5", True, None, 1.234, float("nan"), 10**12)]
        changes += [{"timestamp": v} for v in ("2026-02-30T10:00:00Z", "2026-12-20T10:00:00", "today", None)]
        changes += [{"from_account": v} for v in ("", None, "a b")] + [{"to_account": 5}, {"transaction_id": ""}]
        for change in changes:
            with self.subTest(change=change):
                self.assertEqual(run({**tx(1), **change})[0], 400)
        self.assertEqual(run(tx(1), tx(1))[0], 400)
        self.assertEqual(run()[0], 400)
        for body in (b"{bad", b"[]", b'{"transactions": []}'):
            self.assertEqual(analyze(body)[0], 400)

    def test_reports_at_most_five_errors(self):
        with self.assertRaises(InvalidRequest) as caught:
            validate_request({"datasetId": "DS001", "transactions": [1] * 20})
        self.assertEqual(len(str(caught.exception).split("; ")), 5)

    def test_secret(self):
        self.assertTrue(authorized("s" * 32, "s" * 32))
        for header in (None, "", "x" * 32):
            self.assertFalse(authorized(header, "s" * 32))
        with self.assertRaises(RuntimeError):
            load_settings({"INTERNAL_SERVICE_SECRET": "short"})


if __name__ == "__main__":
    unittest.main()
