"""Tests the FastAPI layer. Skipped when the web packages are not installed."""
import unittest

try:
    from fastapi.testclient import TestClient

    from app.config import Settings
    from app.main import create_app
except (ImportError, RuntimeError):
    TestClient = None

SECRET = "s" * 32
BODY = {"datasetId": "DS001", "transactions": [
    {"transaction_id": "T1", "from_account": "A", "to_account": "B", "amount": 5,
     "timestamp": "2026-12-20T10:35:00+05:30"}]}


@unittest.skipIf(TestClient is None, "install requirements-dev.txt")
class ApiTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(create_app(Settings(secret=SECRET, max_body_bytes=1000)))

    def post(self, secret=SECRET, **kwargs):
        headers = {"X-Internal-Secret": secret} if secret else {}
        return self.client.post("/internal/analyze", headers=headers, **kwargs)

    def test_health_and_analyze(self):
        self.assertEqual(self.client.get("/health").status_code, 200)
        response = self.post(json=BODY)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["summary"]["totalTransactions"], 1)

    def test_rejects_bad_requests(self):
        self.assertEqual(self.post(None, json=BODY).status_code, 401)
        self.assertEqual(self.post("x" * 32, json=BODY).status_code, 401)
        self.assertEqual(self.post(content=b"x" * 2000).status_code, 413)
        self.assertEqual(self.post(content=b"{bad").status_code, 400)
