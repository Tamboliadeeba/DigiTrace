import copy
import unittest
from business_rules.engine import DEFAULT_RULES, enrich


def tx(i, a, b, amount, when="2026-12-20T10:00:00+05:30"):
    return {"transaction_id": i, "from_account": a, "to_account": b, "amount": amount, "timestamp": when}


def run(txs, acc="A", score=30, rules=None):
    out = enrich({"transactions": txs, "rules": rules}, {"accounts": [{"accountId": acc, "riskScore": score}]})
    return out, out["accounts"][0]["ruleAssessment"]


def ids(result):
    return {r["ruleId"] for r in result["triggered"]}


SPLIT = [tx("1", "S", "A", 90000)] + [tx(str(i), "A", f"D{i}", 30000, f"2026-12-20T10:0{i}:00+05:30") for i in (2, 3, 4)]


class Rules(unittest.TestCase):
    def test_distribution_and_ml_score_kept(self):
        out, result = run(SPLIT)
        self.assertIn("BR003", ids(result))
        self.assertEqual(out["accounts"][0]["riskScore"], 30)
        self.assertEqual(result["combinedScore"], 70)  # strong forwarding raises it to High

    def test_strong_forwarding_is_high(self):
        result = run(SPLIT, score=49)[1]
        self.assertEqual((result["combinedScore"], result["combinedLevel"]), (70, "HIGH"))

    def test_disabled(self):
        rules = copy.deepcopy(DEFAULT_RULES)
        for r in rules:
            r["enabled"] = False
        self.assertEqual(run(SPLIT, rules=rules)[1]["triggeredCount"], 0)

    def test_amount(self):
        txs = [tx(str(d), "A", "B", 1000, f"2026-12-{d:02d}T10:00:00Z") for d in range(1, 7)]
        self.assertIn("BR001", ids(run(txs + [tx("x", "A", "B", 50000, "2026-12-08T10:00:00Z")])[1]))

    def test_frequency(self):
        txs = [tx(str(i), "A", "B", 100, f"2026-12-20T10:{i:02d}:00Z") for i in range(12)]
        self.assertIn("BR002", ids(run(txs)[1]))

    def test_loop(self):
        self.assertIn("BR004", ids(run([tx("1", "A", "B", 1), tx("2", "B", "C", 1), tx("3", "C", "A", 1)])[1]))

    def test_dormant(self):
        txs = [tx("0", "A", "B", 100, "2026-10-01T10:00:00Z")]
        txs += [tx(str(i), "A", "B", 10000, f"2026-12-20T10:0{i}:00Z") for i in (1, 2, 3)]
        self.assertIn("BR006", ids(run(txs)[1]))

    def test_bad_rows_and_bad_rule(self):
        rules = copy.deepcopy(DEFAULT_RULES)
        rules[0]["params"] = {}
        out, result = run(SPLIT + [tx("bad", "A", "B", "oops")], rules=rules)
        self.assertEqual(out["skippedRows"], 1)
        self.assertEqual(out["ruleErrors"][0]["ruleId"], "BR001")
        self.assertIn("BR003", ids(result))


if __name__ == "__main__":
    unittest.main()
