# TaskFlow — Drag-and-Drop Kanban Board

ArchintX · Web Development Task (High level) · Plain HTML, CSS and JavaScript. No frameworks, no drag/drop, form or chart libraries.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page shell: header, board region, stats, hint, footer. No board content hard-coded — everything is rendered by JS. |
| `styles.css` | The full visual system (tokens, layout, card states, drag feedback, responsive rules, reduced-motion support). |
| `app.js` | Content loading, rendering, native HTML5 drag and drop, add/delete mutations, localStorage persistence. |
| `content.json` | Board content (`board_name` + `columns[].name` / `columns[].tasks`), fetched at runtime. |
| `screenshots/` | Screenshots of the interactive behaviour. |

Open `index.html` through a local server (recommended, so `fetch('content.json')` runs) or directly from disk — `app.js` keeps an identical built-in copy of `content.json` as a fallback for `file://` contexts where `fetch` of a local file is blocked.

Everything is packaged in `dist/`. Run locally from inside that folder: `cd dist && python -m http.server 5180`, then open <http://localhost:5180>.

Submission PDF: `Rethika- Day 5.pdf` (in this folder).

## What was built

1. **One column per entry in `columns`**, each task rendered as a draggable card. Nothing about column names, counts or task text is hard-coded in the markup — add a column to `content.json` and the board renders it (accent colours cycle from a palette).
2. **Native HTML5 drag and drop only** — `draggable="true"`, `dragstart`, `dragover`, `dragleave`, `drop`, `dragend` and `dataTransfer`. No library. A dashed drop marker shows the exact insertion point, so cards can move **between columns** and **reorder within a column**. A cancelled drag restores the previous layout.
3. **"Add task" input in every column.** Submitting with <kbd>Enter</kbd> (or the form's submit) appends a card to that column, clears and refocuses the field. Blank/whitespace-only input is ignored.
4. **Delete (×) on every card**, always visible on touch and revealed on hover on desktop; removes the card immediately.
5. **Persistence.** Every mutation (move, add, delete) writes the full board to `localStorage` under `taskflow.board.v1`, and the page restores that state on load, so a reload returns the exact same board — same cards, same order, same columns. The header pill reports "Saved just now" and "Restored your last board". If stored data is unreadable, it is ignored and the `content.json` board renders instead of a broken page.
6. **Phone-width layout.** Columns stack vertically below 780px, card and input hit targets grow, the delete button stays visible, and column lists stop scrolling internally so the page scrolls as a whole. Touch devices (where iOS Safari does not fire HTML5 drag events) get a press-and-hold drag using pointer events that reuses the same `moveTask()` mutation and the same save path — so touch and mouse end in exactly the same stored state.

## Motion and visual design

All motion is CSS, driven by one easing curve (`cubic-bezier(0.22, 1, 0.36, 1)`) so the interface feels consistent:

- **On load** — columns rise into place in sequence, cards follow with a per-card stagger.
- **Hover** — cards lift with a deeper shadow and reveal an accent bar; the delete control fades and slides in; count pills and stat tiles respond; the column's `+` rotates while the add field is focused.
- **While dragging** — the source card fades to a dashed ghost, the target column tints to its own accent, its dot scales up, and a dashed drop slot opens where the card will land.
- **On drop** — the moved card settles with a short scale pulse; the destination count pill pops with the column accent.
- **On add** — the new card animates in; **on delete** — the card fades and shrinks out before it is removed from state.
- **Feedback** — the save pill flashes green with a scaling dot, and a toast slides up for add/delete.

The header is a frosted sticky bar, columns use per-column accent tints, and the type scale is Inter with tightened tracking. `prefers-reduced-motion: reduce` turns all of this off, leaving an instant, static interface.

## Persistence check

1. Open the board, drag a card to another column, reorder a card, add a task, delete a task.
2. Reload the page (F5 / Ctrl+R).
3. The board comes back exactly as left: same columns, same card order, same added/deleted tasks, and the same column counts. The header pill confirms the restore.

This was verified during the build: a task added through the column field was still present, in the same position, after a full reload — the board reported 14 tasks on load instead of the 13 in `content.json`.

To reset to the original `content.json` board, clear the site's local storage (`localStorage.removeItem('taskflow.board.v1')`).

## Drag API used

Native HTML5 Drag and Drop API only:

- `draggable="true"` on each `.card`
- `dragstart` — records the dragged task id, sets `dataTransfer.effectAllowed = 'move'` and `setData('text/plain', id)`, fades the source card
- `dragover` — `preventDefault()` to allow the drop, `dropEffect = 'move'`, computes the insertion point from card midpoints and moves a single `.drop-slot` marker
- `drop` — reads the marker's next sibling to derive the target index, then splices the task into state
- `dragleave` / `dragend` — clean up hints, restore on cancel

The touch fallback uses pointer events (`pointerdown`/`pointermove`/`pointerup`) with a floating clone; this is only a compatibility path for touch screens and is not used for mouse drags.

## Fields in `content.json` that were ambiguous

- **`content.json` was not present in the workspace** for this build, so the schema described in the brief (`board_name`, `columns[]` with `name` and `tasks[]`) was implemented and a TaskFlow sample file matching it was authored. The app reads whatever `content.json` sits next to `index.html`; replacing the file is enough — no code changes needed.
- **No per-task ids or metadata** (`id`, `assignee`, `priority`, `created_at`): tasks are plain strings, so identity has to be generated client-side. Any structural metadata added later would need a rendering decision, which the brief does not define.
- **No column ids**: columns are identified by array position (`col-0`, `col-1`, …). The data has no stable column key, so columns are matched by index after load and only column *names* are displayed.
- **No column order/limit field**: the array order is treated as the display order, and any number of columns is accepted.
- **Task text was not guaranteed unique**: cards are keyed by generated ids, not by text, so duplicate task strings are allowed and stay independently draggable.
- **No board "done" semantics** for any column name: nothing special-cases `Done`, since the brief defines no column behaviour beyond display.

## Screenshots

`screenshots/board.png` — board at 1440 × 900.
`screenshots/mobile.png` — phone-width (390 px) stacking with visible delete controls.
