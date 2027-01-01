"""Made-up TEST data in the shape the Node backend sends for a case report."""


def sample_data():
    return {
        "reportId": "RPT-CASE001-20270101", "generatedOn": "2027-01-01", "caseId": "CASE001", "status": "OPEN",
        "complaint": {"complaintId": "CMP001", "complainant": "Test User", "amount": 50000, "transactionId": "TXN001"},
        "suspect": {"account": "ACC_M", "riskScore": 91, "riskLevel": "HIGH"},
        "reasons": ["Money was sent to 3 accounts within ten minutes.",
                    "98% of received money was sent on within one hour."],
        "trail": [
            {"title": "Into the suspect account", "more": 0,
             "rows": [{"from": "ACC_V1", "to": "ACC_M", "amount": 50000, "count": 1, "reported": True}]},
            {"title": "Sent on by the suspect account", "more": 0,
             "rows": [{"from": "ACC_M", "to": "ACC_B", "amount": 35000, "count": 2, "reported": False}]},
        ],
        "disclaimer": "This report is generated using automated transaction analysis and investigation data. "
                      "It indicates suspicious patterns and does not constitute proof of fraud.",
    }
