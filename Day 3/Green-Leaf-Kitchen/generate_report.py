import os
import docx
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn
import win32com.client

doc = docx.Document()

# Page Margins
for s in doc.sections:
    s.top_margin = Inches(0.8)
    s.bottom_margin = Inches(0.8)
    s.left_margin = Inches(0.8)
    s.right_margin = Inches(0.8)

# Colors
C_DARK = RGBColor(0x20, 0x35, 0x2A)   # Forest Dark
C_GREEN = RGBColor(0x31, 0x5D, 0x43)  # Accent Green
C_BLUE = "1B64C2"                     # Clickable link blue

def add_hyperlink(paragraph, url, text, color=C_BLUE, underline=True):
    part = paragraph.part
    r_id = part.relate_to(url, docx.opc.constants.RELATIONSHIP_TYPE.HYPERLINK, is_external=True)
    hyperlink = OxmlElement('w:hyperlink')
    hyperlink.set(qn('r:id'), r_id)
    new_run = OxmlElement('w:r')
    rPr = OxmlElement('w:rPr')
    if color:
        c = OxmlElement('w:color')
        c.set(qn('w:val'), color)
        rPr.append(c)
    if underline:
        u = OxmlElement('w:u')
        u.set(qn('w:val'), 'single')
        rPr.append(u)
    f = OxmlElement('w:rFonts')
    f.set(qn('w:ascii'), 'Calibri')
    f.set(qn('w:hAnsi'), 'Calibri')
    rPr.append(f)
    new_run.append(rPr)
    text_node = OxmlElement('w:t')
    text_node.text = text
    new_run.append(text_node)
    hyperlink.append(new_run)
    paragraph._p.append(hyperlink)

# Title
title_p = doc.add_paragraph()
title_run = title_p.add_run("RETHIKA – DAY 3")
title_run.font.name = "Calibri"
title_run.font.size = Pt(22)
title_run.font.bold = True
title_run.font.color.rgb = C_DARK

sub_p = doc.add_paragraph()
sub_run = sub_p.add_run("Green Leaf Kitchen – Restaurant Menu Page Implementation Report\nPrepared by: Rethika S")
sub_run.font.name = "Calibri"
sub_run.font.size = Pt(13)
sub_run.font.color.rgb = C_GREEN
sub_run.font.bold = True

doc.add_paragraph().paragraph_format.space_after = Pt(6)

def add_heading(text):
    h = doc.add_paragraph()
    h.paragraph_format.space_before = Pt(12)
    h.paragraph_format.space_after = Pt(3)
    r = h.add_run(text)
    r.font.name = "Calibri"
    r.font.size = Pt(14)
    r.font.bold = True
    r.font.color.rgb = C_GREEN
    return h

def add_body(text):
    p = doc.add_paragraph()
    p.paragraph_format.space_after = Pt(5)
    p.paragraph_format.line_spacing = 1.15
    r = p.add_run(text)
    r.font.name = "Calibri"
    r.font.size = Pt(10.5)
    r.font.color.rgb = C_DARK
    return p

# Live Demo Section
add_heading("Live Deployment & Interactive Demo")
demo_p = doc.add_paragraph()
demo_p.paragraph_format.space_after = Pt(6)
demo_run_label = demo_p.add_run("Live URL (Netlify): ")
demo_run_label.font.name = "Calibri"
demo_run_label.font.size = Pt(11)
demo_run_label.font.bold = True
demo_run_label.font.color.rgb = C_DARK
add_hyperlink(demo_p, "https://gleeful-lollipop-3d592a.netlify.app/", "https://gleeful-lollipop-3d592a.netlify.app/")

note_run = demo_p.add_run(" (Clickable link — opens the deployed live website in any browser)")
note_run.font.name = "Calibri"
note_run.font.size = Pt(10)
note_run.font.italic = True
note_run.font.color.rgb = RGBColor(0x55, 0x55, 0x55)

# 1. Project Overview & Objective
add_heading("1. Project Overview & Objective")
add_body(
    "This Day 3 submission covers the development, responsive design, and live deployment of the single-page "
    "restaurant website for Green Leaf Kitchen. The objective was to build a modern, lightweight, accessible, "
    "and visually engaging interface using semantic HTML5, modern CSS3, and vanilla JavaScript (ES6+). "
    "The website loads all restaurant branding and menu data dynamically from content.json without requiring "
    "external dependencies or build tooling."
)

# 2. Checklist & Implementation Fields
add_heading("2. Summary of Page Requirements & Fields Covered")

table = doc.add_table(rows=1, cols=3)
table.style = "Table Grid"
hdr_cells = table.rows[0].cells
headers = ["Requirement / Field", "Implementation Details", "Status"]
for i, name in enumerate(headers):
    hdr_cells[i].text = name
    for p in hdr_cells[i].paragraphs:
        for r in p.runs:
            r.font.bold = True
            r.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)
    shading_elm = parse_xml(r'<w:shd {} w:fill="315D43"/>'.format(nsdecls("w")))
    hdr_cells[i]._tc.get_or_add_tcPr().append(shading_elm)

field_data = [
    ("Live Deployment URL", "https://gleeful-lollipop-3d592a.netlify.app/ (Live on Netlify, fully responsive).", "Live"),
    ("HTML / CSS / JS Files", "Implemented via clean semantic files (index.html, styles.css, script.js). No build step required.", "Completed"),
    ("Content Data Source", "Fetched asynchronously from content.json using JavaScript fetch() API and rendered dynamically.", "Completed"),
    ("Category Count", "3 distinct categories: Starters, Main Course, and Desserts.", "Completed"),
    ("Total Menu Items", "7 items in total (2 Starters, 3 Main Course, 2 Desserts) rendered with names, prices (formatted with ₹), and descriptions.", "Completed"),
    ("Footer Information", "Displays restaurant operating hours (11:00 AM – 10:30 PM, all days) and physical address (12 Lake View Road, Chennai).", "Completed"),
    ("Hero Section & Visual Art", "Chef mascot cleanly isolated with AI background removal (transparent PNG), glowing halo backdrop, and smooth hover motion.", "Completed"),
    ("Responsive Design", "Adapts fluidly from a 3-column desktop layout to an optimized single-column mobile view with flexible typography and touch-friendly spacing.", "Completed"),
    ("Ambiguities / Unclear Items", "No ambiguous requirements found. All provided data was accurately presented without alteration or mock data.", "Verified")
]

for item, detail, status in field_data:
    row_cells = table.add_row().cells
    row_cells[0].text = item
    row_cells[1].text = detail
    row_cells[2].text = status
    for c in row_cells:
        for p in c.paragraphs:
            for r in p.runs:
                r.font.name = "Calibri"
                r.font.size = Pt(9.5)

doc.add_paragraph().paragraph_format.space_after = Pt(6)

# 3. Technical Architecture & File Structure
add_heading("3. Architecture & File Structure")
add_body("The project structure adheres to modular web development standards:")
files_bullet = [
    "index.html: Accessible semantic HTML5 layout defining page shell, brand topbar, hero showcase, menu grid container, and footer.",
    "styles.css: Custom responsive styles utilizing CSS custom properties (--ink, --green, --lime, --paper), fluid typography clamp(), CSS Grid, Flexbox, ambient glow, and media queries.",
    "script.js: Lightweight async JavaScript to fetch content.json and safely render menu categories and cards into the DOM.",
    "content.json: Structured JSON data containing the brand identity, hours, address, and menu catalog.",
    "chef.png: High-resolution transparent PNG mascot placed prominently in the hero section."
]
for b in files_bullet:
    p = doc.add_paragraph(b, style="List Bullet")
    p.paragraph_format.space_after = Pt(2)
    for r in p.runs:
        r.font.name = "Calibri"
        r.font.size = Pt(10)

# 4. Screenshots & Visual Proof
add_heading("4. Page Previews (Desktop & Mobile)")
add_body("Below are the full-page previews captured at desktop resolution (1440px) and mobile viewport (390px):")

desktop_img_path = r"c:\Users\Rethika.S\OneDrive\Desktop\Green-Leaf-Kitchen\Rethika Day 3\screenshot-desktop.png"
phone_img_path = r"c:\Users\Rethika.S\OneDrive\Desktop\Green-Leaf-Kitchen\Rethika Day 3\screenshot-phone.png"

p_desk_title = doc.add_paragraph("Figure 1: Desktop Viewport Preview (1440px wide)")
p_desk_title.runs[0].font.bold = True
p_desk_title.runs[0].font.size = Pt(10.5)
doc.add_picture(desktop_img_path, width=Inches(6.2))
doc.add_paragraph().paragraph_format.space_after = Pt(8)

p_mob_title = doc.add_paragraph("Figure 2: Mobile Viewport Preview (390px wide)")
p_mob_title.runs[0].font.bold = True
p_mob_title.runs[0].font.size = Pt(10.5)
doc.add_picture(phone_img_path, width=Inches(3.2))

# 5. Conclusion
add_heading("5. Conclusion")
add_body(
    "The Green Leaf Kitchen website satisfies all technical and design guidelines for Day 3. "
    "The page is live on Netlify, completely responsive, and all deliverables have "
    "been organized in the 'Rethika Day 3' submission folder and the 'dist' package."
)

out_docx_day3 = os.path.abspath(r"c:\Users\Rethika.S\OneDrive\Desktop\Green-Leaf-Kitchen\Rethika Day 3\Rethika Day 3 Report.docx")
out_docx_dist = os.path.abspath(r"c:\Users\Rethika.S\OneDrive\Desktop\Green-Leaf-Kitchen\green-leaf-kitchen\dist\Rethika Day 3 Report.docx")
out_pdf_day3 = os.path.abspath(r"c:\Users\Rethika.S\OneDrive\Desktop\Green-Leaf-Kitchen\Rethika Day 3\Rethika Day 3 Report.pdf")
out_pdf_dist = os.path.abspath(r"c:\Users\Rethika.S\OneDrive\Desktop\Green-Leaf-Kitchen\green-leaf-kitchen\dist\Rethika Day 3 Report.pdf")

doc.save(out_docx_day3)
doc.save(out_docx_dist)
print("DOCX saved successfully.")

# Convert to PDF via Word COM Automation
print("Converting DOCX to PDF...")
word = win32com.client.Dispatch("Word.Application")
word.Visible = False
try:
    wdoc = word.Documents.Open(out_docx_day3)
    wdoc.SaveAs(out_pdf_day3, FileFormat=17) # 17 = wdFormatPDF
    wdoc.SaveAs(out_pdf_dist, FileFormat=17)
    wdoc.Close()
    print("PDF generated successfully at:", out_pdf_day3)
finally:
    word.Quit()

print("ALL_DONE")
