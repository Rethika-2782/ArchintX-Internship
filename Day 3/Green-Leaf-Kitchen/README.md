# Green Leaf Kitchen — Restaurant Menu Page

A responsive restaurant menu page made with plain HTML, CSS and JavaScript. The page loads the supplied `content.json` using JavaScript `fetch()` and renders the restaurant details, categories and menu items dynamically. No framework, package installation or build step is required.

## Run locally

1. Extract the ZIP.
2. Open a terminal in the `green-leaf-kitchen` folder.
3. Run:

   ```bash
   python -m http.server 5500
   ```

   On Windows, you can also use:

   ```bash
   py -m http.server 5500
   ```

4. Open `http://localhost:5500` in your browser.
5. Stop the server with `Ctrl + C`.

Run through localhost rather than opening `index.html` directly, because the page fetches `content.json`.

## Files

- `index.html` — page structure
- `styles.css` — visual design, CSS-only 3D-inspired decoration and responsive layout
- `script.js` — fetches the JSON and renders the page
- `content.json` — supplied restaurant data

## Task write-up

- **HTML/CSS/JS files:** `index.html`, `styles.css`, `script.js`.
- **Content file:** `content.json` is loaded dynamically with `fetch('./content.json')`.
- **Category count:** 3 — Starters, Main Course and Desserts.
- **Menu item count:** 7 total — 2 Starters, 3 Main Course items and 2 Desserts. Each item displays its supplied name, price formatted with `₹`, and description.
- **Footer fields:** the supplied hours and address are displayed.
- **Responsive check:** the category cards change from a three-column desktop grid to a single-column layout on phone-width screens. Flexible sizing, `min-width: 0`, `overflow-wrap: anywhere` and spacing adjustments prevent long descriptions from overflowing.
- **Anything unclear:** no supplied field appears ambiguous. The page does not add menu items or alter the supplied restaurant details.

The visual styling and abstract CSS decoration are presentation only; all restaurant/menu information and descriptive copy shown on the page come from `content.json`.

## Screenshots

No screenshots or downloaded images are included. After testing, create a `screenshots` folder and save your own desktop and phone captures there if required for submission.
