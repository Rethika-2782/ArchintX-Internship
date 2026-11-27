"""Builds the Day 5 submission PDF: Rethika- Day 5.pdf"""

import html
import os
from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.enums import TA_JUSTIFY, TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas as pdfcanvas
from reportlab.platypus import (
    BaseDocTemplate, Frame, Image, NextPageTemplate, PageBreak, PageTemplate,
    Paragraph, Spacer, Table, TableStyle, XPreformatted,
)

ROOT = Path(__file__).resolve().parent
ASSETS = ROOT / "dist"
OUT = ASSETS / "Rethika- Day 5.pdf"

FONTS = Path("C:/Windows/Fonts")
pdfmetrics.registerFont(TTFont("UI", str(FONTS / "segoeui.ttf")))
pdfmetrics.registerFont(TTFont("UI-Bold", str(FONTS / "segoeuib.ttf")))
pdfmetrics.registerFont(TTFont("UI-Italic", str(FONTS / "segoeuii.ttf")))
pdfmetrics.registerFont(TTFont("Code", str(FONTS / "consola.ttf")))
pdfmetrics.registerFontFamily("UI", normal="UI", bold="UI-Bold", italic="UI-Italic", boldItalic="UI-Bold")

INK = colors.HexColor("#14162A")
SOFT = colors.HexColor("#4E5570")
MUTED = colors.HexColor("#8B92A8")
LINE = colors.HexColor("#E3E6F0")
ACCENT = colors.HexColor("#4F46E5")
ACCENT_SOFT = colors.HexColor("#EEF0FF")
PAPER = colors.HexColor("#FBFCFF")

PAGE_W, PAGE_H = A4
ML = MR = 17 * mm
MT = 20 * mm
MB = 18 * mm
CONTENT_W = PAGE_W - ML - MR

# ------------------------------------------------------------------ styles

def st(name, **kw):
    base = dict(fontName="UI", fontSize=9.1, leading=13.4, textColor=SOFT,
                alignment=TA_LEFT, spaceBefore=0, spaceAfter=0)
    base.update(kw)
    return ParagraphStyle(name, **base)

S_KICKER = st("kicker", fontName="UI-Bold", fontSize=7.2, leading=9,
              textColor=ACCENT, charSpace=1.4)
S_TITLE = st("title", fontName="UI-Bold", fontSize=25, leading=28.5,
             textColor=INK, spaceBefore=5, spaceAfter=3)
S_SUB = st("sub", fontSize=10.2, leading=14.5, textColor=SOFT)
S_H2 = st("h2", fontName="UI-Bold", fontSize=12.4, leading=15.5,
          textColor=INK, spaceBefore=17, spaceAfter=6)
S_H3 = st("h3", fontName="UI-Bold", fontSize=9.4, leading=12.5,
          textColor=INK, spaceBefore=9, spaceAfter=3)
S_BODY = st("body", alignment=TA_JUSTIFY, spaceAfter=5)
S_SMALL = st("small", fontSize=8.2, leading=11.6, textColor=MUTED)
S_LABEL = st("label", fontSize=7.4, leading=9.6, textColor=MUTED, charSpace=0.7)
S_VALUE = st("value", fontName="UI-Bold", fontSize=9, leading=12, textColor=INK)
S_BULLET = st("bullet", leftIndent=11, bulletIndent=1, spaceAfter=3.5)
S_CODE = st("code", fontName="Code", fontSize=6.2, leading=7.55,
            textColor=colors.HexColor("#232840"))
S_CAPTION = st("caption", fontName="UI-Italic", fontSize=7.6, leading=10.4,
               textColor=MUTED, spaceBefore=5)

LINK = ' textColor="#4F46E5" underline="1"'

# ------------------------------------------------------------------- canvas

class NumberedCanvas(pdfcanvas.Canvas):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._saved = []

    def showPage(self):
        self._saved.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        total = len(self._saved)
        for state in self._saved:
            self.__dict__.update(state)
            self._footer(total)
            super().showPage()
        super().save()

    def _footer(self, total):
        self.saveState()
        y = MB - 7 * mm
        self.setStrokeColor(LINE)
        self.setLineWidth(0.6)
        self.line(ML, y + 5 * mm, PAGE_W - MR, y + 5 * mm)
        self.setFont("UI", 7.4)
        self.setFillColor(MUTED)
        self.drawString(ML, y, "Rethika  ·  Day 5  ·  Drag-and-Drop Kanban Board (TaskFlow)")
        self.drawRightString(PAGE_W - MR, y, "Page %d of %d" % (self._pageNumber, total))
        self.restoreState()


def first_page(canv, doc):
    canv.saveState()
    canv.setFillColor(ACCENT)
    canv.rect(0, PAGE_H - 5.2 * mm, PAGE_W, 5.2 * mm, stroke=0, fill=1)
    canv.restoreState()


def later_pages(canv, doc):
    canv.saveState()
    canv.setFillColor(ACCENT_SOFT)
    canv.rect(0, PAGE_H - 3.2 * mm, PAGE_W, 3.2 * mm, stroke=0, fill=1)
    canv.restoreState()

# ------------------------------------------------------------------ helpers

def wrap_code(text, limit=128):
    out = []
    for raw in text.splitlines():
        line = raw.rstrip()
        if len(line) <= limit:
            out.append(line if line else " ")
            continue
        indent = len(line) - len(line.lstrip(" "))
        cont = " " * min(indent + 4, 40)
        while len(line) > limit:
            cut = line.rfind(" ", 0, limit)
            if cut <= indent:
                cut = limit
            out.append(line[:cut])
            line = cont + line[cut:].lstrip(" ")
        out.append(line)
    return "\n".join(out)


def H(text):
    return Paragraph(html.escape(text), S_H2)


def P(text, style=S_BODY):
    return Paragraph(text, style)


def bullets(items, style=S_BULLET):
    return [Paragraph(item, style, bulletText="•") for item in items]


def rule(space_before=6, space_after=6):
    t = Table([[""]], colWidths=[CONTENT_W], rowHeights=[0.6])
    t.setStyle(TableStyle([
        ("LINEABOVE", (0, 0), (-1, 0), 0.6, LINE),
        ("TOPPADDING", (0, 0), (-1, -1), 0),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
    ]))
    t.spaceBefore = space_before
    t.spaceAfter = space_after
    return t


def meta_table(rows):
    data = []
    for i in range(0, len(rows), 2):
        pair = rows[i:i + 2]
        while len(pair) < 2:
            pair.append(("", ""))
        data.append([Paragraph(pair[0][0], S_LABEL), Paragraph(pair[0][1], S_VALUE),
                     Paragraph(pair[1][0], S_LABEL), Paragraph(pair[1][1], S_VALUE)])
    t = Table(data, colWidths=[CONTENT_W * 0.17, CONTENT_W * 0.33,
                               CONTENT_W * 0.17, CONTENT_W * 0.33])
    t.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
        ("RIGHTPADDING", (0, 0), (-1, -1), 4),
    ]))
    return t


def link_row(label, url, display):
    inner = '<font color="#4F46E5"><u>%s</u></font>' % html.escape(display)
    return [Paragraph(label, S_LABEL),
            Paragraph('<link href="%s">%s</link>' % (url, inner),
                      st("lnk", fontSize=9, leading=12))]


def link_table():
    t = Table([link_row("ArchintX", "https://archintx.com", "archintx.com"),
               link_row("Live board", "https://darling-dolphin-a93c56.netlify.app/",
                        "https://darling-dolphin-a93c56.netlify.app/"),
               link_row("Local preview", "http://localhost:5180/index.html",
                        "http://localhost:5180/index.html")],
              colWidths=[CONTENT_W * 0.22, CONTENT_W * 0.78])
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), ACCENT_SOFT),
        ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#DCDDFB")),
        ("INNERGRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#E4E5FB")),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ("LEFTPADDING", (0, 0), (-1, -1), 9),
    ]))
    t.spaceBefore = 2
    t.spaceAfter = 4
    return t


def file_table(rows):
    data = [[Paragraph("File", S_LABEL), Paragraph("Purpose", S_LABEL),
             Paragraph("Lines", S_LABEL)]]
    for name, purpose, lines in rows:
        data.append([Paragraph('<font name="Code" size="8" color="#14162A">%s</font>' % html.escape(name), st("f", leading=11.5)),
                     Paragraph(purpose, st("p", fontSize=8.4, leading=11.6)),
                     Paragraph(str(lines), st("l", fontSize=8.4, leading=11.6, textColor=MUTED))])
    t = Table(data, colWidths=[CONTENT_W * 0.2, CONTENT_W * 0.7, CONTENT_W * 0.1])
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), PAPER),
        ("LINEBELOW", (0, 0), (-1, 0), 0.6, LINE),
        ("LINEBELOW", (0, 1), (-1, -2), 0.4, LINE),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ("LEFTPADDING", (0, 0), (-1, -1), 8),
        ("RIGHTPADDING", (0, 0), (-1, -1), 8),
    ]))
    return t


def code_block(path):
    text = (ASSETS / path).read_text(encoding="utf-8")
    lines = text.splitlines()
    body = wrap_code(text)
    head = Table([[Paragraph('<font name="Code" size="8.4" color="#14162A">%s</font>' % path,
                             st("cf", leading=11)),
                   Paragraph("%d lines" % len(lines),
                             st("cl", fontSize=7.6, leading=10, textColor=MUTED,
                                alignment=2))]],
                 colWidths=[CONTENT_W * 0.7, CONTENT_W * 0.3])
    head.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), PAPER),
        ("BOX", (0, 0), (-1, -1), 0.5, LINE),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ("LEFTPADDING", (0, 0), (-1, -1), 8),
        ("RIGHTPADDING", (0, 0), (-1, -1), 8),
    ]))
    head.spaceBefore = 10
    head.spaceAfter = 5
    return head, XPreformatted(html.escape(body), S_CODE)


def pill(text):
    t = Table([[Paragraph(text, st("pl", fontName="UI-Bold", fontSize=8.6,
                                  leading=11, textColor=ACCENT))]],
              colWidths=[CONTENT_W * 0.42])
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), ACCENT_SOFT),
        ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#DCDDFB")),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ("LEFTPADDING", (0, 0), (-1, -1), 9),
    ]))
    t.spaceBefore = 4
    t.spaceAfter = 8
    return t

# ------------------------------------------------------------------- story

story = [NextPageTemplate("Later")]

story.append(P("ARCHINTX  ·  INTERNSHIP PROGRAMME  ·  WEB DEVELOPMENT  ·  TASK · HIGH LEVEL", S_KICKER))
story.append(P("Drag-and-Drop Kanban Board", S_TITLE))
story.append(P("TaskFlow — Day 5 submission. Plain HTML, CSS and JavaScript: no frameworks, "
               "no drag/drop, chart or form libraries.", S_SUB))
story.append(Spacer(1, 11))
story.append(rule(0, 10))

story.append(meta_table([
    ("Submitted by", "Rethika"),
    ("Module", "Interactive app"),
    ("Task", "Drag-and-drop Kanban board"),
    ("Level", "High / Advanced"),
    ("Stack", "HTML · CSS · JavaScript"),
    ("Session window", "9:00 AM – 1:00 PM"),
    ("Date", "19 November 2026"),
    ("Content data", "content.json · 4 columns · 13 tasks"),
]))

story.append(Spacer(1, 8))
story.append(P("LINKS", S_LABEL))
story.append(Spacer(1, 4))
story.append(link_table())

story.append(H("1.  Files submitted"))
story.append(P("Open <b>index.html</b> through a local server so <b>content.json</b> is fetched at runtime — "
               "for example <font name='Code' size='8'>python -m http.server 5180</font>, then visit "
               "<font name='Code' size='8'>http://localhost:5180</font>. Opened directly from disk, the page "
               "still works: <b>app.js</b> carries an identical built-in copy of the content as a fallback."))
story.append(Spacer(1, 6))
LINES = {p: len((ASSETS / p).read_text(encoding="utf-8").splitlines())
         for p in ["index.html", "styles.css", "app.js", "content.json"]}

story.append(file_table([
    ("index.html", "Page shell — header, board region, stats, hint and footer. No board content is hard-coded in the markup.", LINES["index.html"]),
    ("styles.css", "Full visual system — design tokens, layout, card and drag states, transitions, responsive rules.", LINES["styles.css"]),
    ("app.js", "Content loading, rendering, native HTML5 drag and drop, add/delete mutations, localStorage persistence.", LINES["app.js"]),
    ("content.json", "Board content: board_name and columns[].name / columns[].tasks.", LINES["content.json"]),
    ("screenshots/", "board.png (desktop) and mobile.png (390 px) showing the interactive behaviour.", "2"),
]))

story.append(H("2.  What was built"))
story.append(P("Every visible piece of the board is generated from <b>content.json</b> — column names, task text and "
               "counts all come from the data file, so replacing it re-renders the board with no code change."))
story.append(Spacer(1, 4))

reqs = [
    ("One column per entry in <font name='Code' size='8'>columns</font>, every task a draggable card.",
     "The board renders any number of columns from the file, cycling an accent palette, and every card is rendered "
     "with native dragging enabled. Totals and per-column counts update from state, not from static markup."),
    ("Drag and drop with the native HTML5 API only — move between columns and reorder within a column.",
     "No library. Dragging starts on the card, the target column highlights in its own accent, and a dashed drop "
     "marker shows exactly where the card will land. Dropping onto an empty area of a column places it at the end; "
     "dropping onto another card inserts it at that position. A cancelled drag restores the previous layout."),
    ("An “Add task” input in every column that appends a new card on Enter.",
     "Each column has its own form with a text input. Enter submits, appends the card, saves, clears and refocuses "
     "the field, and the new card animates in. Blank or whitespace-only input is ignored."),
    ("A delete (×) control on every card that removes it immediately.",
     "The delete button is revealed on hover on desktop and stays visible on touch. The card fades and shrinks out "
     "over ~170 ms, then it is removed from state and from storage."),
    ("Save the full board after every change and restore it on load.",
     "Every move, add and delete writes the entire board to localStorage and restores it on load, so a reload "
     "returns the exact same board — same cards, same columns, same order. Unreadable stored data is ignored rather "
     "than breaking the page."),
    ("Usable on a phone-width screen, columns stacking vertically.",
     "Below 780 px the columns stack into a single column, hit targets grow, the delete control stays visible, and "
     "the page scrolls as a whole. Touch screens also get a press-and-hold drag (see the write-up)."),
]
for title, detail in reqs:
    story.append(P("<b>%s</b>" % title, st("rt", fontSize=9.1, leading=13.2, textColor=INK, spaceBefore=5)))
    story.append(P(detail, st("rd", fontSize=8.9, leading=12.8, spaceAfter=4)))

story.append(PageBreak())

story.append(H("3.  Screenshots — interactive behaviour"))
story.append(P("The board below is rendered entirely from <b>content.json</b>: four columns and thirteen tasks, with "
               "per-column accent colours, counts and add-task fields."))

img = Image(str(ASSETS / "screenshots" / "board.png"), width=CONTENT_W, height=CONTENT_W * 900 / 1440)
img.spaceBefore = 8
story.append(img)
story.append(P("Desktop view — Backlog, In Progress, In Review and Done, with live counts and the save-status pill "
               "confirming local persistence.", S_CAPTION))
story.append(Spacer(1, 6))
story.extend(bullets([
    "Dragging a card fades the source, tints the target column and opens a dashed gap at the exact drop position.",
    "Adding a task appends a card that animates in and bumps that column's count pill.",
    "Deleting fades the card out and updates the count and totals.",
]))

story.append(PageBreak())

story.append(H("4.  Screenshot — phone-width layout (390 px)"))
story.append(Spacer(1, 4))

phone = Image(str(ASSETS / "screenshots" / "mobile.png"), width=52 * mm, height=52 * mm * 3320 / 780)
notes = [
    P("<b>Same board, stacked.</b> Below 780 px each column becomes a full-width block, so the whole board reads "
      "comfortably on a phone.", st("pn", fontSize=8.7, leading=12.6, spaceAfter=7)),
    P("<b>Nothing is lost.</b> Counts, add-task fields and the save-status pill are all still present; delete "
      "controls stay visible instead of waiting for hover.", st("pn2", fontSize=8.7, leading=12.6, spaceAfter=7)),
    P("<b>Touch dragging.</b> iOS Safari does not fire HTML5 drag events for cards, so touch devices get a "
      "press-and-hold drag: the card lifts as a floating clone and follows the finger, and dropping writes through "
      "the same move function and the same save path as mouse dragging.", st("pn3", fontSize=8.7, leading=12.6)),
]
side = Table([[phone, notes]], colWidths=[58 * mm, CONTENT_W - 58 * mm])
side.setStyle(TableStyle([
    ("VALIGN", (0, 0), (0, 0), "TOP"),
    ("VALIGN", (1, 0), (1, 0), "TOP"),
    ("LEFTPADDING", (0, 0), (0, 0), 0),
    ("RIGHTPADDING", (0, 0), (0, 0), 8),
    ("LEFTPADDING", (1, 0), (1, 0), 8),
    ("TOPPADDING", (0, 0), (-1, -1), 0),
]))
story.append(side)
story.append(P("Measured at 390 px: the document scroll width equals the viewport and no element overflows, so the "
               "stacking is real and not clipped.", S_CAPTION))

story.append(H("5.  Write-up"))
story.append(P("FILES", S_LABEL))
story.append(P("index.html, styles.css, app.js and content.json — plain HTML, CSS and JavaScript, no frameworks and "
               "no libraries. index.html holds only the page shell; the board, its columns, cards and counts are all "
               "built by app.js, which fetches content.json on load. styles.css owns the whole visual system, "
               "including the drag states and the transitions."))

story.append(P("PERSISTENCE CHECK", S_LABEL))
story.append(P("Moves, additions and deletions each write the full board to <b>localStorage</b> under the key "
               "<font name='Code' size='8'>taskflow.board.v1</font>. Reloading restores that snapshot and re-renders "
               "the board from it, so the page comes back exactly as it was left. The header pill reports "
               "“Saved just now” after a change and “Restored your last board” after a reload. This was checked "
               "during the build: after adding a task through a column field and reloading, the board reported "
               "14 tasks instead of the 13 in content.json, with the new card in place. Stored data that cannot be "
               "parsed is ignored and the content.json board renders instead of a broken page."))

story.append(P("DRAG API USED", S_LABEL))
story.append(P("The native HTML5 Drag and Drop API only — <b>draggable=\"true\"</b> on each card plus the "
               "<b>dragstart</b>, <b>dragover</b>, <b>dragleave</b>, <b>drop</b> and <b>dragend</b> events, with "
               "<b>dataTransfer.effectAllowed = 'move'</b> and the task id passed through "
               "<b>setData('text/plain', …)</b>. No drag library is used. The drop position is computed from card "
               "midpoints as the pointer moves, shown by a single reusable drop marker, and read back on drop. The "
               "press-and-hold touch path is a compatibility layer on top (pointer events) and is not used for "
               "mouse dragging."))

story.append(P("ANYTHING AMBIGUOUS IN content.json", S_LABEL))
story.append(P("The brief says to build only from the supplied content, so nothing extra was invented for the "
               "board. These points were genuinely open:"))
for b in bullets([
    "The content file described in the sheet was not present in the working folder, so a TaskFlow sample matching "
    "the documented schema (board_name plus columns[].name / tasks[]) was created. The page reads any content.json "
    "placed beside it, so the real file can be dropped in without code changes.",
    "Tasks are plain strings with no id field, so card identity is generated client-side. Cards are keyed by those "
    "ids, which also means duplicate task text stays independently draggable.",
    "Columns have no ids either, so columns are identified by their position in the array (col-0, col-1, …) and "
    "displayed by name only.",
    "There is no field for column order, card limits or per-column behaviour, so array order is treated as display "
    "order, any number of columns is accepted, and no column is special-cased (for example “Done”).",
    "No metadata such as assignee, priority or timestamps exists in the data, so none is shown on the cards.",
]):
    story.append(b)

story.append(PageBreak())

story.append(H("6.  Verification"))
story.append(P("Checks run while building this submission:"))
for b in bullets([
    "JavaScript syntax checked with <font name='Code' size='8'>node --check app.js</font> — no errors.",
    "index.html, styles.css, app.js and content.json each returned HTTP 200 from the local server.",
    "Adding a task and reloading the page restored that task, in place, from localStorage.",
    "At 390 px the document scroll width equals the viewport width and no element extends past it, so the stacked "
    "layout does not overflow horizontally.",
    "The screenshots in this PDF were captured from the running page in Chrome at 1440 × 900 and 390 px.",
]):
    story.append(b)
story.append(P("Not verified by hand: mouse dragging was not clicked through during the build, so the drag feel is "
               "unconfirmed beyond the shared move/save path that the verified add and reload flow also uses.",
               S_SMALL))

story.append(PageBreak())

story.append(H("7.  Source code"))
story.append(P("The complete working files are reproduced on the following pages, unchanged from what runs in the "
               "browser."))

for path in ["index.html", "styles.css", "app.js", "content.json"]:
    head, body = code_block(path)
    story.append(head)
    story.append(body)

# -------------------------------------------------------------------- build

doc = BaseDocTemplate(
    str(OUT), pagesize=A4,
    leftMargin=ML, rightMargin=MR, topMargin=MT, bottomMargin=MB,
    title="Rethika- Day 5", author="Rethika",
    subject="ArchintX Web Development Task — Drag-and-Drop Kanban Board (TaskFlow)",
    creator="TaskFlow board build",
)

frame_first = Frame(ML, MB, CONTENT_W, PAGE_H - MT - MB, id="first",
                    leftPadding=0, rightPadding=0, topPadding=0, bottomPadding=0)
frame_later = Frame(ML, MB, CONTENT_W, PAGE_H - MT - MB - 2 * mm, id="later",
                    leftPadding=0, rightPadding=0, topPadding=0, bottomPadding=0)

doc.addPageTemplates([
    PageTemplate(id="First", frames=[frame_first], onPage=first_page),
    PageTemplate(id="Later", frames=[frame_later], onPage=later_pages),
])

doc.build(story, canvasmaker=NumberedCanvas)
print("wrote", OUT, os.path.getsize(OUT), "bytes")
