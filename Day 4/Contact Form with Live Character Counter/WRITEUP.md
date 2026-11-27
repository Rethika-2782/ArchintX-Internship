# Day 4 — Contact Form with Live Character Counter

**Task:** ArchintX Web Development — Intermediate (Forms)
**Build:** Plain HTML, CSS and JavaScript. No framework, no build step, no dependencies.

---

## 1. What was built

A single-page contact form with four fields — **name, email, phone, message** — plus:

- a live character counter under the message textarea that reads `120 / 300` and stops input at the cap;
- a regex phone check that accepts **exactly 10 digits**;
- a regex email check that runs **live as the user types**, not only on submit;
- a valid submit that never reloads the page and swaps the form for the success message.

---

## 2. Files

| File | Purpose |
| :--- | :--- |
| `index.html` | Semantic page shell: identity panel on the left, form card on the right, inline error slots, and the hidden success panel. |
| `style.css` | Design tokens, two-panel layout, field focus / valid / invalid states, counter states, success styling, responsive and reduced-motion rules. |
| `script.js` | All behaviour: counter and cap, live validators, submit handling, success state, reset. |
| `content.json` | The form spec from the brief (field list, `max_length: 300`, `success_message`). See judgement call **J1**. |
| `Rethika- Day 4.pdf` | Submission report: requirements, behaviour, judgement calls, screenshots and the full source of every file, with the live link. |

To view: open `index.html` directly, or serve the folder (`python -m http.server`) and visit the local URL.

---

## 3. Character counter — how it updates live, and the 300 limit

**How it updates.** `updateCounter()` runs on the textarea's `input` event, so it fires on every keystroke, paste, cut, drag-drop and autofill — anything that changes the value. It writes the current length into `#char-count` and leaves `#char-max` at `300`. The counter element is `aria-live="polite"` with `aria-atomic="true"`, so screen-reader users hear the new count, not just the new number.

**The limit.** Three layers, deliberately:

1. On load, JS copies `data-max-length="300"` onto the textarea as a native `maxlength`, so typing and pasting can never exceed 300 characters in the first place.
2. `updateCounter()` also slices anything longer than 300. This catches values that never raised a normal input event — scripted writes, some autofill paths, older browsers that ignore `maxlength` on paste.
3. At exactly 300 the counter switches to `300 / 300` with the `is-limit` styling (red, bold) and the helper text becomes **"Character limit reached — delete a few characters to keep typing."** From 85% (255 characters) the counter turns amber via `is-near`, so the limit is not a surprise.

Both layers were tested: typing past the cap stopped at 300, and forcing 340 characters programmatically also ended at `300` with the counter reading `300 / 300`.

---

## 4. Phone regex — the exact pattern

```js
const PHONE_PATTERN = /^[0-9]{10}$/;
```

Anchored at both ends, exactly ten digits and nothing else. So `9876543210` passes, while `987654321` (9), `98765432109` (11), `+919876543210`, `98765 43210`, `98765-43210` and any letter all fail.

**Feedback while typing.** The field shows progress in the hint (`4 of 10 digits entered.`) rather than an error on the first keypress. A red inline error appears as soon as the value **cannot** become valid — a non-digit character or an 11th digit — and on blur or submit. On exactly ten digits the hint reads `10 of 10 digits — looks good.` and a green tick appears. Messages are specific: `Use digits only — no spaces, +91 or dashes.` versus `Phone number must be exactly 10 digits — 9 entered.`

**Judgement call (J2):** no `maxlength` on the phone input. Capping it at 10 would make an 11-digit error impossible to produce, and the requirement is that the regex rejects it — so the 11th digit is accepted and then rejected with an inline message. The input is `inputmode="numeric"` for a numeric mobile keypad.

---

## 5. Live email check — when it runs, what the user sees

```js
const EMAIL_PATTERN =
  /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*\.[a-zA-Z]{2,}$/;
```

Local part, one `@`, a domain, and a 2+ letter TLD. It rejects spaces, a missing `@`, a missing dot, a trailing dot and one-letter TLDs.

**When it runs.** On **every keystroke** in the email field — no submit required, no blur required.

**What the user sees.**

- Typing an ordinary address such as `a`, `ab`, `abc` leaves the field neutral (grey border, no error) — it can still become valid, and shouting after one letter would be noise.
- As soon as the value contains an `@`, it can no longer be "on its way" without a domain, so an invalid value shows the inline error immediately: `Enter a valid email, e.g. name@company.com.` with a red border, red alert text and `aria-invalid="true"`.
- The moment the full pattern matches, the error clears and a green tick appears.
- Once the field has been blurred or the form submitted, the field is marked *committed* and shows the error on every keystroke, including while deleting.

Errors use `role="alert"`, so the message is announced when it appears. No `type="email"` browser bubble is relied on: the form is `novalidate` and every message is ours; native `type="email"` remains only as a keyboard hint.

---

## 6. Submit, success and reset

- `submit` is intercepted with `preventDefault()`, so the page never reloads.
- Every field is re-validated on submit, all errors are shown at once, the first invalid field receives focus, and a status line tells screen readers the form has errors.
- On a valid submit the form is hidden and the success panel is revealed with the `success_message`: **"Thanks for reaching out — your message has been sent. We'll get back to you within one business day."** Focus moves to the success heading (with a polite status announcement).
- **"Send another message"** clears every value, error, tick, the counter (back to `0 / 300`) and the phone hint, then returns focus to the name field.

**Judgement call (J3):** the reset button is an addition, not a requirement. Without it the success state is a dead end on a one-page task. It is a plain button, no extra flow.

---

## 7. Judgement calls, stated plainly

- **J1 — `content.json` was missing from the task folder** (only `task.pdf` was supplied, while Day 3 shipped one). I authored `content.json` to match the brief exactly: the same four fields, `max_length: 300`, `success_message`, `success_title`, and the submit/reset labels. The page is the implementation of that spec.
- **J1b — the form is static HTML rather than `fetch`-rendered from `content.json`.** The brief says "build the form in HTML using the field list in `content.json`", and static markup means the page also works when opened directly from disk (`file://`), where `fetch` is blocked. The 300 ceiling is read from the textarea's `data-max-length`, so the limit still has a single, visible source and cannot silently drift from the copy.
- **J4 — name: required, at least 2 characters.** The brief lists name as a field but sets no rule, and an unnamed contact form is not usable.
- **J5 — message: required.** Same reasoning; the counter handles the upper bound, so the only gap was an empty message. Minimum length was *not* invented.
- **J6 — validation is live but calibrated.** Errors appear when a value can no longer become valid, or after blur/submit. That keeps the live behaviour the brief asks for without marking a field red on its first character. Every rule is also enforced on submit regardless of timing.
- **J7 — no fake async.** There is no backend in this task, so a valid submit shows the success message immediately rather than faking a network delay or spinner.
- **J8 — `aria-invalid` is removed entirely for untouched fields,** rather than set to `false`, so assistive tech does not announce an error state before the user has typed anything.
- **J9 — fonts** are loaded from Google Fonts with system serif/sans fallbacks; the layout does not depend on the webfont arriving. No images are used — the brand mark and panel texture are CSS only, so the page is three small files.

---

## 8. Verification performed

Tested in a real browser at 1440×900, 1366×768 and 390×844:

- counter incremented per keystroke, turned amber at 255+, and stopped at `300 / 300` with the limit message;
- forced overflow (340 characters set by script) was trimmed to 300;
- phone: `9876543210` valid + tick; `987654321` neutral in progress, red after blur; `98765432109` red while typing; letters rejected with the digits-only message;
- email: `abc@` showed the inline error on typing, before any blur; a complete address cleared it and showed the tick;
- empty submit kept the URL unchanged, showed all four errors and focused the name field;
- valid submit kept the URL unchanged and revealed the success message, then reset restored `0 / 300` and cleared all states;
- no horizontal overflow on mobile; card stays reachable on short screens.
