"""Invented TEST data. Never load this into a real database."""


def sample_data():
    rows = [("TXN001", "ACC_V1", "ACC_M", 50000, "10:00"), ("TXN002", "ACC_V2", "ACC_M", 30000, "10:05"),
            ("TXN003", "ACC_M", "ACC_B", 20000, "10:10"), ("TXN004", "ACC_M", "ACC_B", 15000, "10:11"),
            ("TXN005", "ACC_M", "ACC_C", 25000, "10:12"), ("TXN006", "ACC_M", "ACC_D", 18000, "10:13"),
            ("TXN007", "ACC_B", "ACC_E", 30000, "10:20"), ("TXN008", "ACC_C", "ACC_E", 20000, "10:25"),
            ("TXN009", "ACC_X", "ACC_Y", 1000, "11:00"), ("TXN010", "ACC_P", "ACC_Q", 500, "12:00")]
    scores = {"ACC_M": 91, "ACC_B": 78, "ACC_C": 75, "ACC_D": 50, "ACC_E": 60, "ACC_V1": 10,
              "ACC_V2": 12, "ACC_X": 5, "ACC_Y": 5, "ACC_P": 5, "ACC_Q": 5}
    accounts = [{"accountId": a, "riskScore": s,
                 "riskLevel": "HIGH" if s >= 70 else "MEDIUM" if s >= 40 else "LOW",
                 "reasons": ["Money split into 3 accounts within 5 minutes"] if a == "ACC_M" else [],
                 "modelVersion": "test-v1",
                 "indicators": {"outgoingCount": 4} if a == "ACC_M" else None}
                for a, s in scores.items()]
    return {
        "reportId": "RPT-CASE001-TEST", "generatedAt": "2026-12-31T12:00:00+05:30",
        "requestedBy": "INV001",
        "case": {"caseId": "CASE001", "status": "OPEN", "complaintId": "CMP001",
                 "datasetId": "DS001", "createdAt": "2026-12-28T15:00:00+05:30"},
        "complaint": {"complaintId": "CMP001", "title": "UPI fraud",
                      "description": "Fraud call, money sent.", "amount": 50000,
                      "incidentDate": "2026-12-20", "status": "UNDER_REVIEW",
                      "transactionId": "TXN001"},
        "dataset": {"datasetId": "DS001", "status": "COMPLETED", "filename": "test.csv",
                    "uploadedAt": "2026-12-27T09:00:00+05:30", "uploadedBy": "INV001"},
        "transactions": [{"transaction_id": i, "from_account": a, "to_account": b, "amount": m,
                          "timestamp": f"2026-12-20T{t}:00+05:30"} for i, a, b, m, t in rows],
        "accounts": accounts,
        "history": [
            {"action": "CASE_CREATED", "by": "INV001", "at": "2026-12-28T15:00:00+05:30", "remark": None},
            {"action": "REMARK_ADDED", "by": "INV001", "at": "2026-12-29T11:00:00+05:30",
             "remark": "Requested account statements."}],
    }
