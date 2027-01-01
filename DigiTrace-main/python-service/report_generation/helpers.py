"""Safe text and table helpers. Every stored value goes through clean()."""
import unicodedata
from datetime import datetime, timedelta, timezone
from xml.sax.saxutils import escape

from reportlab.pdfbase import pdfmetrics
from reportlab.platypus import CondPageBreak, HRFlowable, Paragraph, Table, TableStyle

from . import styles
from .styles import STYLES

IST = timezone(timedelta(hours=5, minutes=30))
NOT_RECORDED = "Not recorded"


class Cleaner:
    """Makes stored text safe to print and remembers if anything was replaced."""

    def __init__(self):
        self.replaced = False

    def __call__(self, value):
        if value is None or value == "":
            return NOT_RECORDED
        text = unicodedata.normalize("NFC", str(value))
        text = "".join(c for c in text if c == "\n" or unicodedata.category(c)[0] != "C")
        out = []
        for char in text:
            if char == "\n" or self._supported(char):
                out.append(char)
            else:
                self.replaced = True
                out.append("?")
        return "".join(out)

    @staticmethod
    def _supported(char):
        if styles.FONT == "Helvetica":
            try:
                char.encode("cp1252")
                return True
            except UnicodeEncodeError:
                return False
        return ord(char) in pdfmetrics.getFont(styles.FONT).face.charToGlyph


def para(clean, value, style="body", **kw):
    """Paragraph from untrusted text: markup is escaped, never interpreted."""
    return Paragraph(escape(clean(value)).replace("\n", "<br/>"), STYLES[style], **kw)


def heading(title):
    return [CondPageBreak(90), Paragraph(title, STYLES["h1"]),
            HRFlowable(width="100%", thickness=1.5, color=styles.CYAN, spaceAfter=8)]


def money(value):
    """Rupees with Indian digit grouping."""
    if value is None:
        return NOT_RECORDED
    whole, fraction = f"{abs(float(value)):.2f}".split(".")
    head, tail = whole[:-3], whole[-3:]
    groups = []
    while head:
        groups.insert(0, head[-2:])
        head = head[:-2]
    sign = "-" if float(value) < 0 else ""
    return f"Rs. {sign}{','.join(groups + [tail])}.{fraction}"


def when(value):
    """ISO timestamp -> IST. Plain dates stay as they are."""
    if not value:
        return NOT_RECORDED
    text = str(value)
    if len(text) <= 10:
        return text
    try:
        parsed = datetime.fromisoformat(text.replace("Z", "+00:00"))
    except ValueError:
        return text
    if parsed.tzinfo is None:
        return parsed.strftime("%d %b %Y, %H:%M")
    return parsed.astimezone(IST).strftime("%d %b %Y, %H:%M IST")


def table(clean, header, rows, widths):
    """Data table; the header row repeats on every page."""
    data = [[Paragraph(escape(h), STYLES["head"]) for h in header]]
    data += [[para(clean, v, "cell") for v in row] for row in rows]
    result = Table(data, colWidths=widths, repeatRows=1, splitInRow=1, hAlign="LEFT")
    result.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), styles.NAVY_2),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [styles.WHITE, styles.STRIPE]),
        ("LINEBELOW", (0, 0), (-1, -1), 0.4, styles.PALE),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ]))
    return result


def fields(clean, pairs, widths=(140, 343)):
    """Two-column label/value table."""
    data = [[Paragraph(escape(k), STYLES["label"]), para(clean, v, "cell")] for k, v in pairs]
    result = Table(data, colWidths=list(widths), splitInRow=1, hAlign="LEFT")
    result.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (0, -1), styles.STRIPE),
        ("LINEBELOW", (0, 0), (-1, -1), 0.4, styles.PALE),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
    ]))
    return result


def bullets(clean, items):
    return [para(clean, item, "bullet", bulletText="\u2022") for item in items]
