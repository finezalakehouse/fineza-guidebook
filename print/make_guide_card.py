import qrcode
from qrcode.constants import ERROR_CORRECT_H
from reportlab.lib.pagesizes import letter
from reportlab.lib.units import inch
from reportlab.lib.colors import HexColor, white
from reportlab.pdfgen import canvas
from reportlab.lib.utils import ImageReader

URL = "https://finezalakehouse.com"
OUT = "Guidebook_QR_Card_v1.pdf"

DENIM = HexColor("#1F3A5F")      # same dark denim blue as the Dining and Activities cards
DENIM_MID = HexColor("#3D5A80")
SOFT = HexColor("#E8EEF5")
GREY = HexColor("#56636F")
RULE = HexColor("#C9D3DE")
FAINT = HexColor("#93A1AF")

q = qrcode.QRCode(error_correction=ERROR_CORRECT_H, box_size=20, border=2)
q.add_data(URL)
q.make(fit=True)
q.make_image(fill_color="#1F3A5F", back_color="white").convert("RGB").save("qr_card.png")

CW, CH = 4 * inch, 6 * inch


def draw_card(c, x0, y0):
    cx = x0 + CW / 2
    band_h = 1.1 * inch
    c.setFillColor(DENIM)
    c.rect(x0, y0 + CH - band_h, CW, band_h, stroke=0, fill=1)
    c.setFillColor(white)
    c.setFont("Helvetica", 8.5)
    c.drawCentredString(cx, y0 + CH - 0.32 * inch, "FINEZA LAKEHOUSE")
    c.setFont("Helvetica-Bold", 20)
    c.drawCentredString(cx, y0 + CH - 0.66 * inch, "Your Guest Guide")
    c.setFont("Helvetica", 9.5)
    c.drawCentredString(cx, y0 + CH - 0.91 * inch, "Everything for your stay at 29 Fineza Way")

    qs = 2.0 * inch
    panel = qs + 0.26 * inch
    py = y0 + CH - band_h - 0.2 * inch - panel
    c.setFillColor(SOFT)
    c.roundRect(cx - panel / 2, py, panel, panel, 8, stroke=0, fill=1)
    c.drawImage(ImageReader("qr_card.png"), cx - qs / 2, py + 0.13 * inch, qs, qs)

    ty = py - 0.3 * inch
    c.setFillColor(DENIM)
    c.setFont("Helvetica-Bold", 12.5)
    c.drawCentredString(cx, ty, "Scan with your phone camera")
    c.setFillColor(GREY)
    c.setFont("Helvetica", 9)
    c.drawCentredString(cx, ty - 0.21 * inch, "What's open tonight, this week's events, the lake,")
    c.drawCentredString(cx, ty - 0.36 * inch, "the weather and house info. For Wi-Fi and entry details,")
    c.drawCentredString(cx, ty - 0.51 * inch, "enter the last 4 digits of your reservation phone number.")

    # reassurance box (same four lines as the other cards)
    bw, bh = 3.2 * inch, 0.62 * inch
    by = ty - 0.62 * inch - bh
    c.setFillColor(SOFT)
    c.roundRect(cx - bw / 2, by, bw, bh, 6, stroke=0, fill=1)
    items = ["Free, nothing to buy", "Nothing to download", "No sign-up or login", "No personal info asked"]
    colx = [cx - bw / 2 + 0.2 * inch, cx + 0.1 * inch]
    rowy = [by + bh - 0.24 * inch, by + bh - 0.47 * inch]
    for i, t in enumerate(items):
        x, y = colx[i % 2], rowy[i // 2]
        c.setStrokeColor(DENIM_MID)
        c.setLineWidth(1.4)
        p = c.beginPath()
        p.moveTo(x, y + 3.5); p.lineTo(x + 3, y + 0.5); p.lineTo(x + 8, y + 7)
        c.drawPath(p, stroke=1, fill=0)
        c.setFillColor(DENIM)
        c.setFont("Helvetica", 8.5)
        c.drawString(x + 0.15 * inch, y, t)

    c.setStrokeColor(RULE)
    c.setLineWidth(0.5)
    c.line(x0 + 0.4 * inch, y0 + 0.5 * inch, x0 + CW - 0.4 * inch, y0 + 0.5 * inch)
    c.setFillColor(DENIM_MID)
    c.setFont("Helvetica-Oblique", 9)
    c.drawCentredString(cx, y0 + 0.32 * inch, "Built for our guests by your host, Cindi")
    c.setFillColor(FAINT)
    c.setFont("Helvetica", 7)
    c.drawCentredString(cx, y0 + 0.15 * inch, "finezalakehouse.com")


c = canvas.Canvas(OUT, pagesize=(CW, CH))
c.setTitle("Guidebook QR Card v1 (4x6)")
draw_card(c, 0, 0)
c.showPage()
c.setPageSize(letter)
W, H = letter
x0, y0 = (W - CW) / 2, (H - CH) / 2
draw_card(c, x0, y0)
c.setDash(4, 4)
c.setStrokeColor(HexColor("#B0BEC5"))
c.setLineWidth(0.6)
c.rect(x0, y0, CW, CH)
c.setDash()
c.setFont("Helvetica", 7)
c.setFillColor(FAINT)
c.drawCentredString(W / 2, y0 - 14, "Cut along dashed line  ·  4 × 6 in")
c.showPage()
c.save()
print("saved", OUT)
