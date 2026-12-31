"""DigiTrace palette and ReportLab styles."""
import os

from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont

NAVY = colors.HexColor("#071B38")
NAVY_2 = colors.HexColor("#0B2345")
BLUE = colors.HexColor("#1769AA")
CYAN = colors.HexColor("#27C5F5")
PALE = colors.HexColor("#A9D8FF")
GOLD = colors.HexColor("#F5C84C")
WHITE = colors.HexColor("#FFFFFF")
TEXT = NAVY
MUTED = colors.HexColor("#4A5A73")
STRIPE = colors.HexColor("#EEF7FF")   # very light tint of PALE

FONT, BOLD = "Helvetica", "Helvetica-Bold"

# Optional: set REPORT_FONT and REPORT_FONT_BOLD to .ttf files to show
# characters Helvetica does not have (for example the rupee sign).
_regular, _bold = os.getenv("REPORT_FONT"), os.getenv("REPORT_FONT_BOLD")
if _regular and _bold:
    pdfmetrics.registerFont(TTFont("DT", _regular))
    pdfmetrics.registerFont(TTFont("DT-Bold", _bold))
    pdfmetrics.registerFontFamily("DT", normal="DT", bold="DT-Bold",
                                  italic="DT", boldItalic="DT-Bold")
    FONT, BOLD = "DT", "DT-Bold"


def _style(name, **kw):
    base = dict(fontName=FONT, fontSize=10, leading=14, textColor=TEXT, spaceAfter=4)
    base.update(kw)
    return ParagraphStyle(name, **base)


STYLES = {
    "body": _style("body"),
    "small": _style("small", fontSize=8.5, leading=11, textColor=MUTED),
    "cell": _style("cell", fontSize=8.5, leading=11, spaceAfter=0, wordWrap="CJK"),
    "label": _style("label", fontName=BOLD, fontSize=8.5, leading=11, spaceAfter=0),
    "head": _style("head", fontName=BOLD, fontSize=8.5, leading=11,
                   textColor=WHITE, spaceAfter=0),
    "h1": _style("h1", fontName=BOLD, fontSize=15, leading=19, textColor=NAVY_2,
                 spaceBefore=14, spaceAfter=4, keepWithNext=1),
    "h2": _style("h2", fontName=BOLD, fontSize=11, leading=15, textColor=BLUE,
                 spaceBefore=8, spaceAfter=4, keepWithNext=1),
    "bullet": _style("bullet", leftIndent=12, bulletIndent=2, spaceAfter=2),
}
