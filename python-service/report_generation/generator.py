"""Validates the data, builds the sections and renders the PDF in memory."""
import io
from xml.sax.saxutils import escape

from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from reportlab.platypus import (BaseDocTemplate, Frame, NextPageTemplate, PageBreak,
                                PageTemplate, Paragraph, Spacer)

from graph_analysis.builder import GraphDataError
from graph_analysis.service import analyse_graph

from . import sections, styles
from .analysis import summarise
from .chart import draw_network
from .helpers import Cleaner, when

PAGE_W, PAGE_H = A4
MARGIN = 56
CONFIDENTIAL = "CONFIDENTIAL - For authorised investigators only"


class ReportDataError(ValueError):
    """The supplied data cannot produce an accurate report."""


def _validate(data):
    if not isinstance(data, dict):
        raise ReportDataError("Report data must be an object")
    for name, key in (("case", "caseId"), ("complaint", "complaintId"), ("dataset", "datasetId")):
        if not isinstance(data.get(name), dict) or not data[name].get(key):
            raise ReportDataError(f"{name} information is missing")
    for name, key in (("complaintId", "complaint"), ("datasetId", "dataset")):
        if data["case"].get(name) != data[key][name]:
            raise ReportDataError(f"Case does not belong to the supplied {key}")
    if data["dataset"].get("status") != "COMPLETED":
        raise ReportDataError("Dataset analysis is not completed")
    if not data.get("accounts"):
        raise ReportDataError("Account risk results are missing")
    if not data.get("reportId") or not data.get("generatedAt"):
        raise ReportDataError("reportId and generatedAt are required")
    if not isinstance(data.get("history"), list):
        raise ReportDataError("history must be a list")


def _context(data):
    _validate(data)
    transactions = data.get("transactions")
    try:
        # Phase 10 does the network analysis; a high limit keeps the whole graph.
        graph = analyse_graph(transactions, data["accounts"],
                              {"limit": len(transactions or []) or 1})
        results = {a["accountId"]: a for a in data["accounts"]}
        ids = [n["id"] for n in graph["nodes"]]
        ranked = sorted((results[i] for i in ids if i in results),
                        key=lambda r: (-float(r["riskScore"]), r["accountId"]))
        for r in ranked:
            r["riskScore"] = float(r["riskScore"])
        counts = {level: sum(1 for r in ranked if r["riskLevel"] == level)
                  for level in sections.LEVELS}
    except (GraphDataError, KeyError, TypeError) as exc:
        raise ReportDataError(f"Invalid analysis data: {exc}") from None
    if not ranked:
        raise ReportDataError("Risk results do not match the accounts in this dataset")
    return {"data": data, "clean": Cleaner(), "graph": graph, "stats": summarise(transactions),
            "ranked": ranked, "counts": counts, "unscored": len(ids) - len(ranked)}


def _numbered_canvas(report_id, generated, test_label):
    """Draws the footer on every page once the total page count is known."""

    class NumberedCanvas(canvas.Canvas):
        def __init__(self, *args, **kwargs):
            super().__init__(*args, **kwargs)
            self._pages = []

        def showPage(self):
            self._pages.append(dict(self.__dict__))
            self._startPage()

        def save(self):
            total = len(self._pages)
            for state in self._pages:
                self.__dict__.update(state)
                self._footer(total)
                super().showPage()
            super().save()

        def _footer(self, total):
            cover = self._pageNumber == 1
            self.setStrokeColor(styles.CYAN)
            self.line(MARGIN, 44, PAGE_W - MARGIN, 44)
            self.setFillColor(styles.PALE if cover else styles.MUTED)
            self.setFont(styles.FONT, 7.5)
            self.drawString(MARGIN, 32, f"DigiTrace  |  {report_id}")
            self.drawRightString(PAGE_W - MARGIN, 32, f"Page {self._pageNumber} of {total}")
            self.drawString(MARGIN, 21, f"Generated {generated}")
            self.drawRightString(PAGE_W - MARGIN, 21, CONFIDENTIAL)
            if test_label:
                self.setFillColor(styles.GOLD if cover else styles.BLUE)
                self.setFont(styles.BOLD, 10)
                self.drawCentredString(PAGE_W / 2, PAGE_H - 24, test_label)

    return NumberedCanvas


def _draw_cover(info):
    def draw(c, _doc):
        c.saveState()
        c.setFillColor(styles.NAVY)
        c.rect(0, 0, PAGE_W, PAGE_H, stroke=0, fill=1)
        c.setFillColor(styles.NAVY_2)
        c.rect(0, 150, PAGE_W, 250, stroke=0, fill=1)
        c.setFillColor(styles.CYAN)
        c.rect(MARGIN, PAGE_H - 150, 60, 5, stroke=0, fill=1)
        c.setFillColor(styles.WHITE)
        c.setFont(styles.BOLD, 40)
        c.drawString(MARGIN, PAGE_H - 200, "DigiTrace")
        c.setFillColor(styles.PALE)
        c.setFont(styles.FONT, 11)
        c.drawString(MARGIN, PAGE_H - 222, "AI-Powered Mule Account Detection System")
        c.setFillColor(styles.WHITE)
        c.setFont(styles.BOLD, 24)
        c.drawString(MARGIN, PAGE_H - 320, "Financial Investigation Report")
        c.setFillColor(styles.GOLD)
        c.setFont(styles.BOLD, 11)
        c.drawString(MARGIN, PAGE_H - 345, "CLASSIFICATION: CONFIDENTIAL")
        y = 360
        for label, value in info:
            c.setFillColor(styles.PALE)
            c.setFont(styles.FONT, 9)
            c.drawString(MARGIN, y, label.upper())
            c.setFillColor(styles.WHITE)
            c.setFont(styles.BOLD, 11)
            c.drawString(MARGIN + 150, y, value)
            y -= 34
        c.restoreState()
    return draw


def _draw_header(case_id):
    def draw(c, _doc):
        c.saveState()
        c.setFillColor(styles.NAVY)
        c.rect(0, PAGE_H - 44, PAGE_W, 44, stroke=0, fill=1)
        c.setFillColor(styles.WHITE)
        c.setFont(styles.BOLD, 12)
        c.drawString(MARGIN, PAGE_H - 28, "DigiTrace")
        c.setFillColor(styles.PALE)
        c.setFont(styles.FONT, 8.5)
        c.drawRightString(PAGE_W - MARGIN, PAGE_H - 27,
                          f"Financial Investigation Report  |  {case_id}")
        c.restoreState()
    return draw


def generate_report(data, test_label=None):
    """Returns the PDF as bytes. Nothing is written to disk."""
    ctx = _context(data)
    clean = ctx["clean"]
    report_id, case_id = clean(data["reportId"]), clean(data["case"]["caseId"])
    generated = when(data["generatedAt"])

    body = []
    for build in (sections.executive_summary, sections.case_and_complaint,
                  sections.dataset_information, sections.transaction_analysis,
                  sections.risk_assessment):
        body += build(ctx)
    body += sections.relationship_analysis(ctx, draw_network)
    body += sections.investigation_history(ctx)
    body += sections.conclusion(ctx)
    if clean.replaced:
        body.append(Spacer(1, 8))
        body.append(Paragraph(escape("Note: some characters could not be displayed by the "
                                     "report font and are shown as '?'."),
                              styles.STYLES["small"]))

    requested = data.get("requestedBy") or "Identity withheld"
    info = [("Report ID", report_id), ("Case ID", case_id), ("Generated", generated),
            ("Investigator", clean(requested))]

    out = io.BytesIO()
    doc = BaseDocTemplate(out, pagesize=A4, title=f"DigiTrace Investigation Report {case_id}",
                          author="DigiTrace", subject="Confidential")
    frame = Frame(MARGIN, 58, PAGE_W - 2 * MARGIN, PAGE_H - 58 - 56, id="body",
                  leftPadding=0, rightPadding=0, topPadding=0, bottomPadding=0)
    doc.addPageTemplates([
        PageTemplate(id="cover", frames=[frame], onPage=_draw_cover(info)),
        PageTemplate(id="body", frames=[frame], onPage=_draw_header(case_id)),
    ])
    doc.build([NextPageTemplate("body"), PageBreak(), *body],
              canvasmaker=_numbered_canvas(report_id, generated, test_label))
    return out.getvalue()
