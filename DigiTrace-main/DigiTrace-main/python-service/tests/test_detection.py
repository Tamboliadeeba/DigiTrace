import json
import tempfile
import unittest

from app.ml import model
from app.ml.features import build_features
from app.ml.synthetic import generate
from app.ml.train import evaluate
from app.services.request_handler import analyze
from app.services.rules import findings


def tx(number, source, target, amount, time):
    return {"transaction_id": f"T{number}", "from_account": source, "to_account": target,
            "amount": amount, "timestamp": f"2026-01-{time}+05:30"}


class FeatureTests(unittest.TestCase):
    def test_flows_splitting_and_forwarding(self):
        f = build_features([
            tx(1, "V", "M", 30000, "01T10:00:00"),
            tx(2, "M", "A", 10000, "01T10:05:00"),
            tx(3, "M", "B", 10000, "01T10:06:00"),
            tx(4, "M", "C", 9000, "01T10:07:00"),
        ]).loc["M"]
        self.assertEqual((f["incoming_count"], f["outgoing_count"], f["total_in"], f["total_out"]), (1, 3, 30000, 29000))
        self.assertEqual((f["unique_senders"], f["unique_receivers"], f["max_receivers_10min"]), (1, 3, 3))
        self.assertAlmostEqual(f["rapid_forward_ratio"], 29 / 30)
        self.assertEqual({r["code"] for r in findings(f)}, {"RAPID_PASS_THROUGH", "RAPID_SPLIT"})

    def test_money_sent_before_receipt_or_too_late_is_not_forwarding(self):
        f = build_features([tx(1, "M", "A", 100, "01T09:00:00"), tx(2, "V", "M", 100, "01T10:00:00"),
                            tx(3, "M", "B", 100, "01T12:00:00")])
        self.assertEqual(f.loc["M", "rapid_forward_ratio"], 0)

    def test_history_features_ignore_the_future(self):
        early = [tx(i, "A", "B", 100, f"0{i}T10:00:00") for i in range(1, 5)]
        later = tx(9, "A", "B", 100000, "09T10:00:00")
        self.assertEqual(build_features(early).loc["A", "amount_spike"], 1)
        self.assertEqual(build_features(early + [later]).loc["A", "amount_spike"], 1000)
        # A large first payment is not compared with smaller payments that came after it.
        first = [tx(1, "A", "B", 100000, "01T10:00:00")] + [tx(i, "A", "B", 100, f"0{i}T10:00:00") for i in range(2, 6)]
        self.assertLessEqual(build_features(first).loc["A", "amount_spike"], 1)

    def test_not_enough_history(self):
        f = build_features([tx(1, "A", "B", 5, "01T10:00:00")])
        self.assertTrue(f[["amount_spike", "activity_spike", "volume_spike"]].isna().all().all())


class ModelTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.features = build_features(generate(seed=1)[0])
        cls.bundle = model.train(cls.features, "v1", "synthetic")

    def test_scores_are_bounded_repeatable_and_calibrated(self):
        first = model.score(self.bundle, self.features)
        self.assertTrue(((first >= 0) & (first <= 100)).all())
        self.assertEqual(first.tolist(), model.score(self.bundle, self.features).tolist())
        again = model.train(self.features, "v2", "synthetic")
        self.assertEqual(first.tolist(), model.score(again, self.features).tolist())
        self.assertLess((first >= 40).mean(), 0.15)

    def test_levels(self):
        self.assertEqual([model.risk_level(v) for v in (0, 39, 40, 69, 70, 100)],
                         ["LOW", "LOW", "MEDIUM", "MEDIUM", "HIGH", "HIGH"])

    def test_save_and_load(self):
        with tempfile.TemporaryDirectory() as folder:
            self.assertIsNone(model.load(folder))
            model.save(self.bundle, folder)
            loaded = model.load(folder)
            self.assertEqual(model.score(loaded, self.features).tolist(), model.score(self.bundle, self.features).tolist())
            with self.assertRaises(ValueError):
                model.save(self.bundle, folder)

    def test_refuses_too_little_data(self):
        with self.assertRaises(ValueError):
            model.train(self.features.head(20), "v1", "synthetic")

    def test_finds_most_synthetic_mules(self):
        metrics = evaluate(self.bundle, seed=2)
        self.assertGreaterEqual(metrics["recall"], 0.7)

    def test_analyze_with_and_without_a_model(self):
        transactions, mules = generate(seed=3)
        body = json.dumps({"datasetId": "DS001", "transactions": transactions + [tx(1, "LONE1", "LONE2", 5, "01T10:00:00")]})
        status, result = analyze(body, self.bundle)
        self.assertEqual((status, result["model"]["status"]), (200, "SCORED"))
        accounts = {a["accountId"]: a for a in result["accounts"]}
        self.assertIsNone(accounts["LONE1"]["riskScore"])
        for account in accounts.values():
            flagged = account["riskScore"] is not None and account["riskScore"] >= 40
            self.assertEqual(bool(account["reasons"]), flagged)
        self.assertEqual(result, analyze(body, self.bundle)[1])
        without = analyze(body)[1]
        self.assertEqual(without["model"], {"status": "UNAVAILABLE"})
        self.assertTrue(all(a["riskScore"] is None for a in without["accounts"]))


if __name__ == "__main__":
    unittest.main()
