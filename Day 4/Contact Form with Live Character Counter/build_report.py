"""Build the Day 4 submission report as HTML (then Chrome prints it to PDF).

Run from the project folder:  python build_report.py
Output: report/report.html  ->  "Rethika- Day 4.pdf"
"""

import base64
import html
import os
import pathlib

ROOT = pathlib.Path(__file__).parent
SHOTS = ROOT / "screenshots"
REPORT_DIR = ROOT / "report"
REPORT_DIR.mkdir(exist_ok=True)

LIVE_URL = "https://contact-form-with-live-character-counter-al2jna-preview.freebuff.page/"

FILES = ["index.html", "style.css", "script.js", "content.json"]
SOURCES = {}
for name in FILES:
    SOURCES[name] = (ROOT / name).read_text(encoding="utf-8")

LINE_COUNTS = {name: len(text.splitlines()) for name, text in SOURCES.items()}
SIZES_KB = {name: round((ROOT / name).stat().st_size / 1024, 1) for name in FILES}

PHONE_RE = "/^[0-9]{10}$/"
EMAIL_RE = r"/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*\.[a-zA-Z]{2,}$/"


def shot(name: str) -> str:
    """Inline a screenshot as a data URI so the PDF never depends on paths."""
    data = (SHOTS / name).read_bytes()
    return "data:image/png;base64," + base64.b64encode(data).decode("ascii")


def code_block(name: str) -> str:
    body = html.escape(SOURCES[name])
    lines = LINE_COUNTS[name]
    return f"""
    <figure class="code-figure">
      <div class="code-head"><span>{name}</span><span>{lines} lines · plain {name.rsplit('.', 1)[1].upper()}</span></div>
      <pre><code>{body}</code></pre>
    </figure>
    """


def file_row(name: str, purpose: str) -> str:
    return (
        "<tr>"
        f"<td class=\"mono\">{name}</td>"
        f"<td>{purpose}</td>"
        f"<td class=\"num\">{LINE_COUNTS[name]}</td>"
        f"<td class=\"num\">{SIZES_KB[name]} KB</td>"
        "</tr>"
    )


requirements = [
    (
        "Form built from the content.json field list",
        "Four fields — full name, email, phone, message — each with a bound label, "
        "placeholder, autocomplete hint and inline error slot.",
        "Done",
    ),
    (
        "Live character counter under the textarea",
        "Updates on every keystroke, paste, cut and autofill, rendered as <b>120 / 300</b> "
        "and announced through an <span class=\"mono\">aria-live</span> region.",
        "Done",
    ),
    (
        "Input stops at max_length (300)",
        "Native <span class=\"mono\">maxlength</span> copied from <span class=\"mono\">data-max-length</span>, "
        "plus a trim guard for scripted and autofilled values; counter switches to a limit state at 300.",
        "Done",
    ),
    (
        "Phone validated with a regex for exactly 10 digits",
        f"<span class=\"mono\">{html.escape(PHONE_RE)}</span> with specific inline errors for letters, "
        "too few and too many digits.",
        "Done",
    ),
    (
        "Email validated with a regex, live while typing",
        "Checked on every keystroke, not only on submit; the inline error appears as soon as the value "
        "cannot become valid, and a tick appears the moment it matches.",
        "Done",
    ),
    (
        "Valid submit prevents reload and shows success_message",
        "<span class=\"mono\">submit</span> is intercepted with <span class=\"mono\">preventDefault()</span>; "
        "the form is swapped for the success panel with the message from the spec.",
        "Done",
    ),
    (
        "Plain HTML, CSS and JavaScript only",
        "No framework, no build step, no runtime dependencies. Google Fonts is the only external request, "
        "with system fallbacks.",
        "Done",
    ),
    (
        "Short write-up of the required points",
        "<span class=\"mono\">WRITEUP.md</span> in the project plus sections 4–6 and 9–10 of this document.",
        "Done",
    ),
]

judgement_calls = [
    (
        "content.json was missing from the task folder",
        "Only <span class=\"mono\">task.pdf</span> was supplied, while Day 3 shipped a data file. I authored "
        "<span class=\"mono\">content.json</span> to match the brief exactly: the same four fields, "
        "<span class=\"mono\">max_length: 300</span>, success title/message and button labels.",
    ),
    (
        "The form is static HTML rather than fetch-rendered",
        "The brief says to build the form in HTML using the field list in <span class=\"mono\">content.json</span>. "
        "Static markup also works when the file is opened directly from disk, where <span class=\"mono\">fetch</span> "
        "is blocked. The 300 ceiling still comes from <span class=\"mono\">data-max-length</span>, so the limit has one visible source.",
    ),
    (
        "Name is required and at least 2 characters",
        "The brief lists the field without a rule; an unnamed contact form is not usable. Message is required for "
        "the same reason — no minimum length was invented.",
    ),
    (
        "Live validation is calibrated, not noisy",
        "Errors surface when a value can no longer become valid, or after blur or submit, so the form does not turn "
        "red on the first character. Every rule is still enforced on submit regardless of timing.",
    ),
    (
        "No maxlength on the phone input",
        "Capping it at ten characters would make an eleven-digit error impossible to demonstrate, and the brief "
        "requires the regex to reject it. The extra digit is accepted, then rejected with an inline message.",
    ),
    (
        "No fake asynchronous submit",
        "There is no backend in this task, so a valid submit shows the success message immediately instead of "
        "simulating a network delay or spinner.",
    ),
    (
        "A reset action on the success state",
        "Not in the brief, but without it the single-page form is a dead end. It is a plain button that clears "
        "all values, errors, ticks and the counter.",
    ),
]

checks = [
    "Counter increments on every keystroke and reads <b>19 / 300</b> in the desktop capture.",
    "Counter turns amber from 255 characters and red at 300, with a “limit reached” notice.",
    "Typing past 300 stops; forcing 340 characters by script is trimmed back to 300.",
    "Phone <span class=\"mono\">9840885966</span> shows a tick and “10 of 10 digits — looks good.”",
    "Phone with 9 digits, 11 digits, letters, spaces or +91 shows a specific inline error.",
    "Email <span class=\"mono\">abc@</span> errors while typing, before any blur.",
    "A complete email clears the error and shows the tick.",
    "Submitting empty keeps the URL unchanged, shows all four errors and focuses the name field.",
    "A valid submit keeps the URL unchanged and reveals the success message.",
    "“Send another message” restores the form, the counter at 0 / 300 and the phone hint.",
    "No horizontal overflow at 390 px; the card stays reachable on short laptop screens.",
    "No console errors; the live URL returns HTTP 200.",
]

COVER_URL = f'<a class="live-chip" href="{LIVE_URL}">{LIVE_URL}</a>'

summary_rows = "".join(
    f"<tr><td class=\"num\">{i}</td><td>{html.escape(r)}</td><td>{d}</td>"
    f"<td class=\"badge\">{s}</td></tr>"
    for i, (r, d, s) in enumerate(requirements, 1)
)

file_rows = "".join(
    file_row(n, p)
    for n, p in [
        ("index.html", "Semantic page shell — identity panel, form card, error slots, success panel."),
        ("style.css", "Design tokens, two-panel layout, field and counter states, responsive rules."),
        ("script.js", "Counter and cap, live validators, submit handling, success state, reset."),
        ("content.json", "The form spec: fields, max_length 300, success_message, labels."),
    ]
)

judgement_items = "".join(
    f"<li><b>{html.escape(title)}</b><span>{body}</span></li>" for title, body in judgement_calls
)

check_items = "".join(f"<li>{c}</li>" for c in checks)

code_sections = "".join(
    f'<section class="sheet code-sheet"><div class="section-label">Source code · {i} of {len(FILES)}</div>'
    f"{code_block(name)}</section>"
    for i, name in enumerate(FILES, 1)
)

HTML_DOC = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>Rethika — Day 4 · Contact Form with Live Character Counter</title>
<style>
  :root {{
    --ink: #141a20;
    --soft: #4d5663;
    --mute: #77808c;
    --pine: #1b5f4c;
    --gold: #b58b4c;
    --line: #ddd7ca;
    --wash: #f7f5ef;
  }}

  @page {{
    size: A4;
    margin: 16mm 15mm 16mm;
  }}

  * {{ box-sizing: border-box; }}
  html, body {{ margin: 0; padding: 0; }}
  body {{
    font-family: "Segoe UI", "Inter", system-ui, sans-serif;
    font-size: 9.6pt;
    line-height: 1.55;
    color: var(--ink);
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }}
  p {{ margin: 0 0 8px; }}
  a {{ color: var(--pine); text-decoration: none; }}
  .mono {{ font-family: Consolas, "Courier New", monospace; font-size: 0.92em; }}

  /* ---------------- cover ---------------- */
  .cover {{
    height: 297mm;
    margin: -16mm -15mm;
    padding: 24mm 20mm 18mm;
    background:
      radial-gradient(120mm 120mm at 88% 88%, rgba(31, 111, 92, 0.55), transparent 70%),
      linear-gradient(165deg, #142622 0%, #0f1a18 55%, #0a1312 100%);
    color: #f2f6f3;
    display: flex;
    flex-direction: column;
    page-break-after: always;
    position: relative;
    overflow: hidden;
  }}
  .cover::after {{
    content: "";
    position: absolute;
    inset: 0;
    background-image:
      linear-gradient(to right, rgba(255,255,255,0.05) 1px, transparent 1px),
      linear-gradient(to bottom, rgba(255,255,255,0.05) 1px, transparent 1px);
    background-size: 15mm 15mm;
    mask-image: radial-gradient(120mm 100mm at 20% 0%, #000, transparent 78%);
    -webkit-mask-image: radial-gradient(120mm 100mm at 20% 0%, #000, transparent 78%);
  }}
  .cover > * {{ position: relative; z-index: 1; }}
  .cover-top {{
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 9pt;
  }}
  .logo {{ display: inline-flex; align-items: center; gap: 8px; font-weight: 600; letter-spacing: 0.02em; }}
  .logo i {{
    width: 12pt; height: 12pt; border: 1.2pt solid #eef3f0; border-radius: 3pt;
    transform: rotate(45deg); position: relative; display: inline-block;
  }}
  .logo i::after {{
    content: ""; position: absolute; inset: 2.6pt; background: #d8b478; border-radius: 1pt;
  }}
  .cover-kicker {{ color: rgba(242,246,243,0.55); letter-spacing: 0.16em; text-transform: uppercase; font-size: 7.6pt; }}
  .cover-day {{
    position: absolute; top: 26mm; right: 18mm; z-index: 0;
    font-family: Georgia, serif; font-size: 120pt; line-height: 1;
    color: rgba(216, 180, 120, 0.10); letter-spacing: -0.04em;
  }}
  .cover-main {{ margin-top: auto; }}
  .cover-eyebrow {{
    color: #d8b478; font-size: 7.8pt; letter-spacing: 0.22em; text-transform: uppercase;
    font-weight: 600; margin-bottom: 6mm;
  }}
  .cover h1 {{
    font-family: Georgia, "Times New Roman", serif;
    font-weight: 500;
    font-size: 40pt;
    line-height: 1.05;
    letter-spacing: -0.01em;
    margin: 0 0 6mm;
  }}
  .cover-sub {{
    color: rgba(242,246,243,0.72);
    max-width: 118mm;
    font-size: 10.4pt;
    line-height: 1.6;
    margin-bottom: 10mm;
  }}
  .live-chip {{
    display: inline-block;
    color: #f7fbf8;
    background: rgba(31, 111, 92, 0.55);
    border: 0.8pt solid rgba(216, 180, 120, 0.65);
    border-radius: 30pt;
    padding: 3.4mm 6mm;
    font-size: 9pt;
    letter-spacing: 0.01em;
    word-break: break-all;
  }}
  .cover-meta {{
    margin-top: auto;
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 5mm;
    border-top: 0.7pt solid rgba(242,246,243,0.18);
    padding-top: 6mm;
    font-size: 9pt;
  }}
  .cover-meta span {{
    display: block; color: rgba(242,246,243,0.48);
    font-size: 7.4pt; letter-spacing: 0.14em; text-transform: uppercase; margin-bottom: 1.5mm;
  }}
  .cover-meta strong {{ font-weight: 600; color: #eef3f0; }}

  /* ---------------- body sheets ---------------- */
  .sheet {{ }}  /* flows naturally so pages stay full */
  .sheet.new-page {{ page-break-before: always; }}

  .doc-head {{
    display: flex; justify-content: space-between; align-items: baseline;
    page-break-after: avoid;
    border-bottom: 1.4pt solid var(--ink);
    padding-bottom: 3mm; margin-bottom: 7mm;
    font-size: 8pt; letter-spacing: 0.14em; text-transform: uppercase; color: var(--mute);
  }}
  .doc-head b {{ color: var(--ink); letter-spacing: 0.08em; }}

  h2 {{
    font-family: Georgia, "Times New Roman", serif;
    font-size: 20pt; font-weight: 500; letter-spacing: -0.01em;
    margin: 0 0 3mm;
    page-break-after: avoid;
  }}
  h3 {{
    font-size: 10.6pt; font-weight: 700; margin: 8mm 0 2.4mm;
    letter-spacing: 0.01em;
    page-break-after: avoid;
  }}
  h3:first-of-type {{ margin-top: 0; }}
  .lede {{ color: var(--soft); font-size: 10pt; margin-bottom: 7mm; max-width: 165mm; }}
  .section-label {{
    font-size: 7.6pt; letter-spacing: 0.16em; text-transform: uppercase;
    color: var(--gold); font-weight: 700; margin-bottom: 2.4mm;
  }}

  .kpis {{ display: grid; grid-template-columns: repeat(4, 1fr); gap: 3mm; margin: 0 0 7mm; }}
  .kpi {{ border: 0.7pt solid var(--line); border-radius: 2.5mm; padding: 3.4mm 3.6mm; background: var(--wash); }}
  .kpi span {{ display: block; font-size: 7.2pt; letter-spacing: 0.12em; text-transform: uppercase; color: var(--mute); margin-bottom: 1.6mm; }}
  .kpi strong {{ font-size: 11.4pt; font-weight: 600; }}

  table {{ width: 100%; border-collapse: collapse; margin: 0 0 5mm; font-size: 8.8pt; }}
  thead th {{
    text-align: left; font-size: 7.2pt; letter-spacing: 0.12em; text-transform: uppercase;
    color: var(--mute); font-weight: 700; border-bottom: 0.9pt solid var(--ink);
    padding: 0 2mm 2mm 0;
  }}
  tbody td {{ padding: 2.4mm 2mm 2.4mm 0; border-bottom: 0.5pt solid var(--line); vertical-align: top; }}
  tbody tr:last-child td {{ border-bottom: none; }}
  .num {{ color: var(--mute); font-variant-numeric: tabular-nums; white-space: nowrap; }}
  .num.small {{ width: 9mm; }}
  .keep {{ page-break-inside: avoid; }}
  .badge {{
    display: inline-block; font-size: 7.2pt; font-weight: 700; letter-spacing: 0.08em;
    color: #15533f; background: #e4f0ea; border: 0.5pt solid #c6ded3;
    border-radius: 20pt; padding: 0.8mm 2.4mm; white-space: nowrap;
  }}
  td.badge {{ display: table-cell; text-align: center; border-bottom: none; }}

  .callout {{
    border-left: 2.2pt solid var(--pine);
    background: #f3f8f5;
    padding: 3.6mm 4.4mm;
    border-radius: 0 2mm 2mm 0;
    margin: 5mm 0;
    font-size: 9.2pt;
  }}
  .callout span {{ display: block; font-size: 7.2pt; letter-spacing: 0.14em; text-transform: uppercase; color: var(--pine); font-weight: 700; margin-bottom: 1.4mm; }}
  .callout a {{ word-break: break-all; }}

  .code-inline {{
    display: block; font-family: Consolas, "Courier New", monospace;
    font-size: 8.6pt; background: #f4f4f0; border: 0.5pt solid var(--line);
    border-radius: 2mm; padding: 2.6mm 3.4mm; margin: 2.4mm 0 3mm;
    color: #1b3a31; white-space: pre-wrap; word-break: break-all;
  }}

  ul.clean {{ margin: 0 0 4mm; padding: 0; list-style: none; }}
  ul.clean li {{ padding-left: 5mm; position: relative; margin-bottom: 1.8mm; }}
  ul.clean li::before {{
    content: ""; position: absolute; left: 0; top: 1.7mm;
    width: 2.2mm; height: 2.2mm; border-radius: 50%; background: var(--pine);
  }}
  ol.judgement {{ margin: 0; padding: 0; list-style: none; counter-reset: j; }}
  ol.judgement li {{
    counter-increment: j; position: relative; padding-left: 8mm; margin-bottom: 3.6mm;
    font-size: 9pt;
  }}
  ol.judgement li::before {{
    content: "J" counter(j); position: absolute; left: 0; top: 0.2mm;
    font-size: 7.4pt; font-weight: 700; color: var(--gold); letter-spacing: 0.06em;
    border: 0.6pt solid var(--line); border-radius: 1.4mm; padding: 0.3mm 1.1mm;
  }}
  ol.judgement b {{ display: block; font-weight: 600; margin-bottom: 0.6mm; }}
  ol.judgement span {{ color: var(--soft); }}

  ul.checks {{ margin: 0; padding: 0; list-style: none; font-size: 9pt; }}
  ul.checks li {{ position: relative; padding-left: 6.5mm; margin-bottom: 1.9mm; color: #26323a; }}
  ul.checks li::before {{
    content: ""; position: absolute; left: 0; top: 0.9mm;
    width: 3.6mm; height: 3.6mm; border-radius: 50%; background: #e4f0ea;
    border: 0.6pt solid #bcd8cc;
  }}
  ul.checks li::after {{
    content: ""; position: absolute; left: 1.05mm; top: 1.85mm;
    width: 1.7mm; height: 0.9mm; border-left: 1pt solid var(--pine);
    border-bottom: 1pt solid var(--pine); transform: rotate(-45deg);
  }}

  /* ---------------- figures ---------------- */
  figure.shot {{ margin: 0 0 5mm; page-break-inside: avoid; }}
  figure.shot img {{
    width: 100%; display: block; border-radius: 2.4mm;
    border: 0.7pt solid var(--line); background: #fff;
  }}
  figure.shot figcaption {{
    font-size: 7.8pt; color: var(--mute); margin-top: 2mm;
    letter-spacing: 0.01em;
  }}
  .shots-row {{
    display: grid; grid-template-columns: repeat(3, 1fr); gap: 4mm;
    margin-bottom: 5mm; page-break-inside: avoid;
  }}
  .shots-row.two {{ grid-template-columns: 1fr 1fr; }}
  .shots-row figure.shot {{ margin: 0; }}
  .shots-row img {{ max-height: none; object-fit: contain; }}
  figure.shot.shot-desktop {{ width: 158mm; margin: 4mm auto 5mm; }}
  figure.shot.shot-success {{ width: 54mm; margin: 0; }}
  .duo {{
    display: grid; grid-template-columns: 54mm 1fr; gap: 7mm;
    align-items: start; margin: 5mm 0 4mm; page-break-inside: avoid;
  }}
  .duo h4 {{
    margin: 0 0 2mm; font-size: 7.4pt; letter-spacing: 0.14em;
    text-transform: uppercase; color: var(--gold);
  }}
  .duo ul {{ margin: 0; padding: 0; list-style: none; font-size: 8.8pt; }}
  .duo li {{ position: relative; padding-left: 4.6mm; margin-bottom: 2.2mm; color: #2b3740; }}
  .duo li::before {{
    content: ""; position: absolute; left: 0; top: 1.6mm;
    width: 1.8mm; height: 1.8mm; border-radius: 50%; background: var(--pine);
  }}
  .duo .note {{ font-size: 8.2pt; color: var(--mute); margin-top: 3mm; }}

  /* ---------------- code ---------------- */
  .code-sheet {{ page-break-before: always; }}
  .code-figure {{ margin: 0; }}
  .code-head {{
    display: flex; justify-content: space-between; align-items: baseline;
    background: #0f1a18; color: #eef3f0;
    padding: 2.6mm 4mm; border-radius: 2.4mm 2.4mm 0 0;
    font-size: 8.4pt; font-weight: 600;
  }}
  .code-head span:last-child {{ color: rgba(238,243,240,0.55); font-weight: 400; font-size: 7.4pt; letter-spacing: 0.06em; }}
  pre {{
    margin: 0;
    padding: 3.4mm 4mm;
    background: #fbfaf6;
    border: 0.6pt solid var(--line);
    border-top: none;
    border-radius: 0 0 2.4mm 2.4mm;
    font-family: Consolas, "Courier New", monospace;
    font-size: 7.05pt;
    line-height: 1.42;
    color: #1f2b33;
    white-space: pre-wrap;
    word-break: break-word;
    tab-size: 2;
  }}
  pre code {{ font-family: inherit; }}

  .closing {{
    margin-top: 6mm;
    border: 0.7pt solid var(--line);
    border-radius: 2.6mm;
    padding: 5mm;
    background: var(--wash);
    font-size: 9pt;
  }}
  .closing strong {{ display: block; font-size: 10.4pt; margin-bottom: 1.6mm; }}
  .closing a {{ word-break: break-all; }}

  .doc-foot {{
    margin-top: 8mm; padding-top: 3mm; border-top: 0.5pt solid var(--line);
    font-size: 7.4pt; letter-spacing: 0.1em; text-transform: uppercase; color: var(--mute);
    display: flex; justify-content: space-between;
  }}
</style>
</head>
<body>

<!-- ============================ COVER ============================ -->
<section class="cover">
  <div class="cover-day">04</div>
  <div class="cover-top">
    <span class="logo"><i></i> ArchintX</span>
    <span class="cover-kicker">Internship Programme</span>
  </div>

  <div class="cover-main">
    <p class="cover-eyebrow">Web development · Intermediate (forms)</p>
    <h1>Contact Form with<br />Live Character Counter</h1>
    <p class="cover-sub">
      A four-field contact form with a live 300-character counter, regex validation
      on phone and email, and a success state that never reloads the page — built in
      plain HTML, CSS and JavaScript.
    </p>
    {COVER_URL}
  </div>

  <div class="cover-meta">
    <div><span>Submitted by</span><strong>Rethika S</strong></div>
    <div><span>Document</span><strong>Rethika — Day 4</strong></div>
    <div><span>Date</span><strong>18 November 2026</strong></div>
    <div><span>Build</span><strong>HTML · CSS · JS</strong></div>
  </div>
</section>

<!-- ============================ SUMMARY ============================ -->
<section class="sheet">
  <div class="doc-head"><b>Rethika — Day 4</b><span>Contact form · submission report</span></div>

  <h2>Submission summary</h2>
  <p class="lede">
    This document records the Day 4 task: a contact form with a live character counter and
    regex validation on phone and email. It covers what was built, how each requirement is
    met, the judgement calls behind the implementation, the verification performed, the
    screenshots of the live site, and the complete source of every working file.
  </p>

  <div class="kpis">
    <div class="kpi"><span>Fields</span><strong>4</strong></div>
    <div class="kpi"><span>Message cap</span><strong>300 chars</strong></div>
    <div class="kpi"><span>Phone rule</span><strong>10 digits</strong></div>
    <div class="kpi"><span>Dependencies</span><strong>None</strong></div>
  </div>

  <div class="callout">
    <span>Live site</span>
    <a href="{LIVE_URL}">{LIVE_URL}</a>
  </div>

  <h3>Delivered files</h3>
  <table>
    <thead><tr><th>File</th><th>Purpose</th><th class="num">Lines</th><th class="num">Size</th></tr></thead>
    <tbody>{file_rows}</tbody>
  </table>
  <p style="font-size:8.6pt;color:var(--mute)">
    Also included in the submission folder: <span class="mono">WRITEUP.md</span> (the short
    written answer), <span class="mono">screenshots/</span> (the images used here) and this report.
  </p>

  <figure class="shot shot-desktop">
    <img src="{shot('01-desktop-live.png')}" alt="Live contact form on desktop with all fields valid" />
    <figcaption>
      Figure 1 — The live site on desktop: all four fields validated, ticks on name, email and
      phone, and the counter reading 19 / 300.
    </figcaption>
  </figure>
</section>

<!-- ============================ REQUIREMENTS ============================ -->
<section class="sheet" style="margin-top:9mm">
  <div class="doc-head"><b>Requirements</b><span>Coverage against the brief</span></div>

  <div class="keep">
    <h2>Requirement coverage</h2>
    <p class="lede">
      Every point on the task sheet, and where it is implemented. Nothing in the brief was
      left out, and nothing beyond it was added except the reset action noted in section 9.
    </p>

    <table>
      <thead>
        <tr><th class="num small">#</th><th>Requirement</th><th>Implementation</th><th style="width:15mm">Status</th></tr>
      </thead>
      <tbody>{summary_rows}</tbody>
    </table>
  </div>

  <div class="callout">
    <span>Live site</span>
    <a href="{LIVE_URL}">{LIVE_URL}</a>
  </div>
</section>

<!-- ============================ COUNTER + PHONE ============================ -->
<section class="sheet" style="margin-top:9mm">
  <div class="doc-head"><b>Behaviour</b><span>Character counter &amp; phone regex</span></div>

  <h2>The live character counter</h2>
  <p>
    The counter sits in the message label row and shows the current length against the cap,
    for example <b>120 / 300</b>. A single function, <span class="mono">updateCounter()</span>,
    runs on the textarea's <span class="mono">input</span> event, so it recalculates on every
    keystroke, paste, cut, undo, drag-and-drop and autofill — not on a timer and not only on
    submit. The counter is an <span class="mono">aria-live="polite"</span>,
    <span class="mono">aria-atomic="true"</span> region, so a screen reader announces the new
    count rather than just the changed digit.
  </p>

  <h3>What happens at the 300-character limit</h3>
  <ul class="clean">
    <li>On load, JavaScript copies <span class="mono">data-max-length="300"</span> onto the
      textarea as a native <span class="mono">maxlength</span>, so typing and pasting cannot
      exceed the cap in the first place.</li>
    <li><span class="mono">updateCounter()</span> also slices any value longer than 300. That
      catches values that never fire a normal input event — scripted writes, some autofill
      paths, browsers that ignore <span class="mono">maxlength</span> on paste.</li>
    <li>At 300 the counter becomes <b>300 / 300</b> in red, and the helper text switches to
      “Character limit reached — delete a few characters to keep typing.”</li>
    <li>From 85% (255 characters) the counter turns amber first, so the limit is never a surprise.</li>
  </ul>

  <div class="code-inline">counter.classList.toggle("is-near", length &gt;= MAX_MESSAGE * 0.85);
counter.classList.toggle("is-limit", length &gt;= MAX_MESSAGE);</div>

  <h2 style="margin-top:9mm">Phone validation</h2>
  <p>The exact pattern used for the phone number, anchored so nothing can sit before or after it:</p>

  <div class="code-inline">const PHONE_PATTERN = /^[0-9]{10}$/;</div>

  <p>
    Exactly ten digits and nothing else: <span class="mono">9840885966</span> passes, while nine
    digits, eleven digits, <span class="mono">+919840885966</span>, spaces, dashes and letters all
    fail. While typing, the hint reports progress (“7 of 10 digits entered.”); a red inline error
    appears as soon as the value cannot become valid — a non-digit or an eleventh digit — and on
    blur or submit. At ten digits the hint reads “10 of 10 digits — looks good.” with a green tick.
    Messages name the actual problem, for example “Use digits only — no spaces, +91 or dashes.”
  </p>

  <div class="shots-row two" style="grid-template-columns: 1fr 1fr 1fr;">
    <figure class="shot">
      <img src="{shot('02-mobile-hero.png')}" alt="Mobile layout of the contact page" />
      <figcaption>Figure 2 — The same page on a phone: the identity panel stacks above the form.</figcaption>
    </figure>
    <figure class="shot">
      <img src="{shot('03-mobile-form.png')}" alt="Mobile form with email and phone valid" />
      <figcaption>Figure 3 — Mobile: email and phone both in a valid state, ticks visible.</figcaption>
    </figure>
    <figure class="shot">
      <img src="{shot('04-mobile-message.png')}" alt="Mobile phone field at ten digits with message counter" />
      <figcaption>Figure 4 — “10 of 10 digits — looks good.” and the live counter at 13 / 300.</figcaption>
    </figure>
  </div>
</section>

<!-- ============================ EMAIL + SUCCESS ============================ -->
<section class="sheet new-page">
  <div class="doc-head"><b>Behaviour</b><span>Live email check &amp; success state</span></div>

  <h2>Email validation, live</h2>
  <p>The email pattern checks a local part, exactly one <span class="mono">@</span>, a domain and a 2+ letter TLD:</p>

  <div class="code-inline">{html.escape(EMAIL_RE)}</div>

  <p>
    It runs on <b>every keystroke</b> in the email field — no submit or blur required. To stay
    readable it is calibrated: a short value with no <span class="mono">@</span> yet leaves the
    field neutral, because it can still become valid. The moment the value contains an
    <span class="mono">@</span> it can no longer be “on its way” without a domain, so an invalid
    value immediately shows the inline error “Enter a valid email, e.g. name@company.com.” with a
    red border, red alert text and <span class="mono">aria-invalid="true"</span>. As soon as the
    full pattern matches, the error clears and a green tick appears. After blur or submit the field
    is committed and reports on every keystroke, including while the user deletes.
  </p>
  <p>
    Errors use <span class="mono">role="alert"</span> so they are announced when they appear. The
    form is <span class="mono">novalidate</span> and no native browser bubble is relied on — every
    message is the page's own.
  </p>

  <h2 style="margin-top:9mm">Submit and the success message</h2>
  <p>
    The submit handler calls <span class="mono">preventDefault()</span> first, so the page never
    reloads. It then re-validates all four fields, shows every error at once, focuses the first
    invalid field and announces the error count to assistive technology. On a valid submit the
    form is hidden and the success panel is revealed with the spec's
    <span class="mono">success_message</span>: “Thanks for reaching out — your message has been
    sent. We'll get back to you within one business day.” Focus moves to the success heading, and
    “Send another message” clears all values, errors, ticks and the counter and returns focus to
    the name field.
  </p>

  <div class="duo">
    <figure class="shot shot-success">
      <img src="{shot('05-mobile-success.png')}" alt="Success state after a valid submit" />
      <figcaption>Figure 5 — The success state shown after a valid submit, with no page reload.</figcaption>
    </figure>
    <div>
      <h4>What happens on a valid submit</h4>
      <ul>
        <li><b>The page does not reload.</b> The submit event is intercepted before any navigation.</li>
        <li><b>The success message appears</b> exactly as written in <span class="mono">content.json</span>.</li>
        <li><b>Focus moves to the success heading</b> and a polite status announces “Message sent successfully.”</li>
        <li><b>“Send another message” resets</b> every value, error, tick and the counter, then returns focus to the name field.</li>
      </ul>
      <p class="note">
        An invalid submit behaves the opposite way: every field is checked at once, all messages are shown,
        and focus lands on the first field that needs attention.
      </p>
    </div>
  </div>

  <h2 style="margin-top:9mm">Verification performed</h2>
  <ul class="checks">{check_items}</ul>
</section>

<!-- ============================ JUDGEMENT ============================ -->
<section class="sheet" style="margin-top:9mm">
  <div class="doc-head"><b>Reasoning</b><span>Judgement calls &amp; method</span></div>

  <h2>Judgement calls</h2>
  <p class="lede">
    The brief asks for the reasoning behind every judgement call. These are the decisions that
    were not dictated by the task sheet, and why each was made.
  </p>

  <ol class="judgement">{judgement_items}</ol>

  <h3>The brief’s four recorded points</h3>
  <table>
    <thead><tr><th style="width:34mm">Point</th><th>As answered in this build</th></tr></thead>
    <tbody>
      <tr>
        <td><b>Character counter</b></td>
        <td>Updates on every <span class="mono">input</span> event, so it changes per keystroke and reads
        <b>120 / 300</b>. At 300 further input is blocked (native <span class="mono">maxlength</span> plus a
        trim guard), the counter turns red and the helper text announces the limit.</td>
      </tr>
      <tr>
        <td><b>Phone regex</b></td>
        <td><span class="mono">{html.escape(PHONE_RE)}</span> — anchored at both ends, exactly ten digits and
        nothing else, with specific inline errors for letters, too few and too many digits.</td>
      </tr>
      <tr>
        <td><b>Live email check</b></td>
        <td>Runs on every keystroke. The inline error appears as soon as the value contains an
        <span class="mono">@</span> and no longer matches, and after blur or submit it reports on every
        keystroke; a green tick appears the moment the pattern matches.</td>
      </tr>
      <tr>
        <td><b>Files</b></td>
        <td><span class="mono">index.html</span>, <span class="mono">style.css</span> and
        <span class="mono">script.js</span>, with <span class="mono">content.json</span> and
        <span class="mono">WRITEUP.md</span>; all reproduced in full here.</td>
      </tr>
    </tbody>
  </table>

  <h3>Method</h3>
  <p>
    The page was built against the spec first, then exercised in Chrome at 1440×900, 1366×768 and
    390×844: real typing and pasting into each field, a forced 340-character overflow, empty and
    partial submits, a valid submit, and the reset flow. Layout was checked for horizontal overflow
    and for the card staying reachable on short laptop screens. The deployed URL returns HTTP 200
    and logs no console errors.
  </p>

  <div class="closing">
    <strong>Live submission</strong>
    <a href="{LIVE_URL}">{LIVE_URL}</a>
    <p style="margin:2mm 0 0;color:var(--soft)">
      Working files — <span class="mono">index.html</span>, <span class="mono">style.css</span>,
      <span class="mono">script.js</span>, <span class="mono">content.json</span> — follow in full
      in the next pages.
    </p>
  </div>

  <div class="doc-foot"><span>ArchintX · Web development internship</span><span>Rethika — Day 4</span></div>
</section>

{code_sections}

<section class="sheet new-page">
  <div class="doc-head"><b>Rethika — Day 4</b><span>End of submission</span></div>
  <h2>Submission complete</h2>
  <p class="lede">
    All four working files are reproduced in full in the preceding pages. The live site below is the
    deployed build of exactly these files.
  </p>
  <div class="kpis" style="margin:6mm 0 4mm">
    <div class="kpi"><span>Hosting</span><strong>Freebuff Sites</strong></div>
    <div class="kpi"><span>Source</span><strong>3 + 1 files</strong></div>
    <div class="kpi"><span>Report</span><strong>Rethika — Day 4</strong></div>
    <div class="kpi"><span>Submitted</span><strong>18 Nov 2026</strong></div>
  </div>

  <div class="closing">
    <strong>Live site</strong>
    <a href="{LIVE_URL}">{LIVE_URL}</a>
    <p style="margin:2mm 0 0;color:var(--soft)">
      Rethika S · ArchintX Web Development Internship · 18 November 2026
    </p>
    <p style="margin:2mm 0 0;color:var(--soft)">
      Thank you for reviewing this submission.
    </p>
  </div>

  <h3>Running it locally</h3>
  <ul class="clean">
    <li>Open <span class="mono">index.html</span> directly in a browser — the form works from disk,
      because it loads no external data.</li>
    <li>Or serve the folder with <span class="mono">python -m http.server 4174</span> and visit
      <span class="mono">http://127.0.0.1:4174/</span>.</li>
    <li>There is nothing to install and nothing to build.</li>
  </ul>

  <h3>What is in this document</h3>
  <ul class="clean">
    <li><b>Submission summary</b> — files delivered and the live site.</li>
    <li><b>Requirement coverage</b> — every point of the brief against its implementation.</li>
    <li><b>Behaviour</b> — the counter and its limit, the phone regex, the live email check,
      and the submit and success flow, with screenshots.</li>
    <li><b>Reasoning</b> — the judgement calls, the brief’s four recorded points, and the method.</li>
    <li><b>Source code</b> — the complete <span class="mono">index.html</span>,
      <span class="mono">style.css</span>, <span class="mono">script.js</span> and
      <span class="mono">content.json</span>.</li>
  </ul>

  <div class="doc-foot"><span>Plain HTML · CSS · JavaScript</span><span>Rethika — Day 4</span></div>
</section>

</body>
</html>
"""

out = REPORT_DIR / "report.html"
out.write_text(HTML_DOC, encoding="utf-8")
print(f"wrote {out} ({out.stat().st_size / 1024:.0f} KB)")
