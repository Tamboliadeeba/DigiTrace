"""Renders the concise case report. The Node backend decides what it contains."""
import io

from reportlab.lib.pagesizes import A4
from reportlab.platypus import KeepTogether, SimpleDocTemplate, Spacer

from . import styles
from .helpers import Cleaner, bullets, fields, heading, money, para, table

PAGE_W, PAGE_H = A4
MARGIN = 56


class ReportDataError(ValueError):
    """The supplied data cannot produce an accurate report."""


def _page(case_id):
    def draw(c, doc):
        c.saveState()
        c.setFillColor(styles.NAVY)
        c.rect(0, PAGE_H - 62, PAGE_W, 62, stroke=0, fill=1)
        c.setFillColor(styles.CYAN)
        c.rect(0, PAGE_H - 65, PAGE_W, 3, stroke=0, fill=1)
        c.setFillColor(styles.WHITE)
        c.setFont(styles.BOLD, 18)
        c.drawString(MARGIN, PAGE_H - 39, "DigiTrace")
        c.setFont(styles.FONT, 10)
        c.drawRightString(PAGE_W - MARGIN, PAGE_H - 38, "Investigation Report")
        c.setFillColor(styles.MUTED)
        c.setFont(styles.FONT, 7.5)
        c.drawString(MARGIN, 28, f"CONFIDENTIAL  |  {case_id}")
        c.drawRightString(PAGE_W - MARGIN, 28, f"Page {doc.page}")
        c.restoreState()
    return draw


def generate_report(data, test_label=None):
    """Returns the PDF as bytes. Nothing is written to disk."""
    try:
        clean = Cleaner()
        case_id = clean(data["caseId"])
        complaint, suspect = data["complaint"], data["suspect"]
        show = lambda v: "Not available" if v in (None, "") else v
        amount = lambda v: "Not available" if v is None else money(v)
        score = suspect["riskScore"]

        body = [para(clean, test_label, "h2")] if test_label else []
        body += heading("Report Information") + [fields(clean, [
            ("Report ID", data["reportId"]), ("Case ID", case_id),
            ("Generated on", data["generatedOn"]), ("Investigation status", data["status"])])]
        body += heading("Complaint Details") + [fields(clean, [
            ("Complaint ID", show(complaint["complaintId"])), ("Complainant", show(complaint["complainant"])),
            ("Reported amount", amount(complaint["amount"])), ("Transaction ID", show(complaint["transactionId"]))])]
        body += heading("Suspect Account") + [fields(clean, [
            ("Account", show(suspect["account"])),
            ("Risk score", "Not scored" if score is None else f"{score} / 100"),
            ("Risk level", suspect["riskLevel"] or "Not Scored")])]
        body += heading("Reason for Suspicion") + bullets(clean, data["reasons"])
        body += heading("Money Trail")
        for stage in data["trail"]:
            rows = [[r["from"], "->", r["to"], amount(r["amount"]),
                     f"{r['count']}" + (" (includes reported)" if r["reported"] else "")] for r in stage["rows"]]
            block = [para(clean, stage["title"], "h2"),
                     table(clean, ["From", "", "To", "Amount", "Transfers"], rows, (130, 25, 130, 100, 98))]
            if stage["more"]:
                block.append(para(clean, f"{stage['more']} more account links are not shown.", "small"))
            body.append(KeepTogether(block))
        if not data["trail"]:
            body.append(para(clean, "No transfers are available for the suspect account."))
        body += [Spacer(1, 16), para(clean, data["disclaimer"], "small")]
    except (KeyError, TypeError, ValueError, AttributeError) as exc:
        raise ReportDataError(f"Invalid report data: {exc}") from None

    out = io.BytesIO()
    doc = SimpleDocTemplate(out, pagesize=A4, leftMargin=MARGIN - 6, rightMargin=MARGIN - 6, topMargin=72,
                            bottomMargin=44, title=f"DigiTrace Investigation Report {case_id}", author="DigiTrace")
    doc.build(body, onFirstPage=_page(case_id), onLaterPages=_page(case_id))
    return out.getvalue()
