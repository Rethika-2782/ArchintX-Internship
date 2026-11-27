# RETHIKA – DAY 3
## Green Leaf Kitchen — Restaurant Menu Page Implementation Report
**Prepared by:** Rethika S

---

### Live Deployment & Interactive Demo
- **Live Netlify URL:** [https://gleeful-lollipop-3d592a.netlify.app/](https://gleeful-lollipop-3d592a.netlify.app/) *(Click to open live site)*

---

### 1. Project Overview & Objective
This submission covers the development, responsive design, and live deployment of the single-page restaurant website for **Green Leaf Kitchen**. The objective was to build a modern, lightweight, accessible, and visually engaging interface using semantic HTML5, modern CSS3, and vanilla JavaScript (ES6+). The website loads all restaurant branding and menu data dynamically from `content.json` using the native JavaScript `fetch()` API without any external dependencies or build tooling.

---

### 2. Summary of Page Requirements & Fields Covered

| Requirement / Field | Implementation Details | Status |
| :--- | :--- | :---: |
| **Live Deployment URL** | [https://gleeful-lollipop-3d592a.netlify.app/](https://gleeful-lollipop-3d592a.netlify.app/) (Live on Netlify, fully responsive). | Live |
| **HTML / CSS / JS Files** | `index.html`, `styles.css`, `script.js` created and structured semantically. | Completed |
| **Content Data Source** | `content.json` loaded dynamically via `fetch('./content.json')`. | Completed |
| **Category Count** | 3 distinct categories: **Starters**, **Main Course**, and **Desserts**. | Completed |
| **Menu Item Count** | **7 items total** (2 Starters, 3 Main Course, 2 Desserts) rendered with names, rupee-formatted prices (`₹`), and descriptions. | Completed |
| **Footer Information** | Operating hours (`11:00 AM – 10:30 PM, all days`) and physical address (`12 Lake View Road, Chennai`) displayed clearly. | Completed |
| **Visual Presentation** | Chef mascot isolated with AI background removal (transparent PNG), glowing halo backdrop, and smooth hover animation. | Completed |
| **Responsive Design** | Adapts from a 3-column desktop grid to an optimized single-column layout on phone screens with defensive text-wrapping (`overflow-wrap: anywhere`). | Completed |
| **Ambiguities / Unclear Items** | None found. All supplied data fields are presented cleanly without mock data. | Verified |

---

### 3. File Inventory

- `Rethika Day 3 Report.pdf`: **Official PDF report document with clickable link and embedded screenshots.**
- `Rethika Day 3 Report.docx`: Formatted Microsoft Word report document.
- `index.html`: Accessible page shell with header, hero showcase, menu grid, and footer.
- `styles.css`: Full responsive styling with CSS variables, fluid typography (`clamp()`), and grid systems.
- `script.js`: Clean asynchronous loader and DOM renderer.
- `content.json`: Supplied restaurant metadata and catalog data.
- `chef.png`: Isolated transparent chef image for the hero section.
- `screenshot-desktop.png`: Full-page capture at desktop resolution (1440px wide).
- `screenshot-phone.png`: Full-page capture at mobile resolution (390px wide).

---

### 4. Running the Project Locally

```bash
# In the green-leaf-kitchen directory:
python -m http.server 8000
```
Open **`http://localhost:8000`** in any modern web browser.
