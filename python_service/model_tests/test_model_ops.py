import tempfile
import unittest
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from model_ops.monitor import drift, evaluate, make_baseline, quality
from model_ops.registry import load_model, train


def txs(n=60, scale=1):
    return [{"transaction_id": f"T{i}", "from_account": f"A{i}", "to_account": f"B{i}",
             "amount": (i + 1) * 100 * scale, "timestamp": "2026-12-20T10:00:00Z"} for i in range(n)]


def features(rows):
    return pd.DataFrame(rows).groupby("from_account")[["amount"]].sum()


LABELS = [{"accountId": f"A{i}", "label": int(i >= 30)} for i in range(60)]


class ModelOps(unittest.TestCase):
    def test_metrics(self):
        m = evaluate([1, 1, 0, 0], [0.9, 0.1, 0.8, 0.1])
        self.assertEqual(m["confusion"], {"tp": 1, "tn": 1, "fp": 1, "fn": 1})
        self.assertIsNone(evaluate(None, []))
        self.assertIsNone(evaluate([0, 0], [0.1, 0.1])["recall"])

    def test_quality_and_drift(self):
        bad = txs(2) + [{"transaction_id": "x", "amount": "oops"}]
        self.assertEqual(quality(bad)["invalidRows"], 1)
        base = make_baseline(txs())
        self.assertEqual(drift(base, txs())[0]["status"], "STABLE")
        self.assertEqual(drift(base, txs(scale=100))[0]["status"], "DRIFT")
        self.assertEqual(drift(base, txs(5))[0]["status"], "INSUFFICIENT_DATA")

    def test_train_load_and_no_overwrite(self):
        with tempfile.TemporaryDirectory() as folder:
            make = lambda: RandomForestClassifier(n_estimators=10, random_state=1)
            out = train("v2", txs(), LABELS, features, make, folder)
            self.assertEqual(out["testMetrics"]["samples"], 15)
            self.assertEqual(out["trainMetrics"]["samples"], 45)
            self.assertTrue(load_model(folder, "v2", out["sha256"]))
            with self.assertRaises(ValueError):
                train("v2", txs(), LABELS, features, make, folder)
            with self.assertRaises(ValueError):
                load_model(folder, "v2", "wrong")


if __name__ == "__main__":
    unittest.main()
