/* ---------------------------------------------------------------
   ArchintX — Contact form behaviour
   Vanilla JavaScript, no dependencies. Everything below is wired
   from the DOM so the page also works when opened as a file.
   --------------------------------------------------------------- */

(function () {
  "use strict";

  /* --------------------------- patterns --------------------------- */

  // Exactly ten digits, nothing else: no +91, spaces, dashes or letters.
  const PHONE_PATTERN = /^[0-9]{10}$/;

  // One @ with a local part, a domain, and a 2+ letter TLD.
  const EMAIL_PATTERN =
    /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*\.[a-zA-Z]{2,}$/;

  // Message ceiling mirrors content.json → fields[3].max_length.
  const MAX_MESSAGE = Number(
    document.getElementById("message").dataset.maxLength || 300
  );

  /* ---------------------------- nodes ----------------------------- */

  const form = document.getElementById("contact-form");
  const successPanel = document.getElementById("success");
  const successTitle = document.getElementById("success-title");
  const successMessage = document.getElementById("success-message");
  const resetButton = document.getElementById("reset-form");
  const status = document.getElementById("form-status");

  const fields = {
    name: {
      input: document.getElementById("name"),
      wrap: document.querySelector('[data-field="name"]'),
      error: document.getElementById("name-error"),
    },
    email: {
      input: document.getElementById("email"),
      wrap: document.querySelector('[data-field="email"]'),
      error: document.getElementById("email-error"),
    },
    phone: {
      input: document.getElementById("phone"),
      wrap: document.querySelector('[data-field="phone"]'),
      error: document.getElementById("phone-error"),
      hint: document.getElementById("phone-hint"),
    },
    message: {
      input: document.getElementById("message"),
      wrap: document.querySelector('[data-field="message"]'),
      error: document.getElementById("message-error"),
      hint: document.getElementById("message-hint"),
    },
  };

  const counter = document.getElementById("message-counter");
  const charCount = document.getElementById("char-count");
  const charMax = document.getElementById("char-max");

  const phoneHintDefault = fields.phone.hint.textContent;

  /* --------------------------- helpers ---------------------------- */

  /** Show an inline error and mark the field invalid. */
  function setInvalid(field, message) {
    field.error.textContent = message;
    field.error.hidden = false;
    field.wrap.classList.add("is-invalid");
    field.wrap.classList.remove("is-valid");
    field.input.setAttribute("aria-invalid", "true");
  }

  /** Clear the error, optionally marking the field valid. */
  function setValid(field) {
    field.error.hidden = true;
    field.error.textContent = "";
    field.wrap.classList.remove("is-invalid");
    field.wrap.classList.add("is-valid");
    field.input.setAttribute("aria-invalid", "false");
  }

  /** Neutral: no error, no tick (empty or untouched field). */
  function setNeutral(field) {
    field.error.hidden = true;
    field.error.textContent = "";
    field.wrap.classList.remove("is-invalid", "is-valid");
    field.input.removeAttribute("aria-invalid");
  }

  /* -------------------------- validators -------------------------- */

  const validators = {
    name(value) {
      if (value.trim() === "") return "Please enter your name.";
      if (value.trim().length < 2) return "Your name needs at least 2 characters.";
      return null;
    },

    email(value) {
      if (value.trim() === "") return "Please enter your email address.";
      if (!EMAIL_PATTERN.test(value.trim())) {
        return "Enter a valid email, e.g. name@company.com.";
      }
      return null;
    },

    phone(value) {
      if (value === "") return "Please enter your phone number.";
      if (!PHONE_PATTERN.test(value)) {
        const digits = (value.match(/[0-9]/g) || []).length;
        if (/[^0-9]/.test(value)) {
          return "Use digits only — no spaces, +91 or dashes.";
        }
        if (digits < 10) {
          return `Phone number must be exactly 10 digits — ${digits} entered.`;
        }
        return "Phone number must be exactly 10 digits.";
      }
      return null;
    },

    message(value) {
      if (value.trim() === "") return "Please add a short message.";
      return null;
    },
  };

  /* --------------------- character counter ------------------------ */

  /**
   * Keeps the counter and the 300-character ceiling in sync.
   * `maxlength` blocks typing/pasting past the cap; the extra trim
   * covers values set by scripts, autofill or older browsers.
   */
  function updateCounter() {
    const input = fields.message.input;

    if (input.value.length > MAX_MESSAGE) {
      input.value = input.value.slice(0, MAX_MESSAGE);
    }

    const length = input.value.length;
    charCount.textContent = String(length);
    charMax.textContent = String(MAX_MESSAGE);

    counter.classList.toggle("is-near", length >= MAX_MESSAGE * 0.85);
    counter.classList.toggle("is-limit", length >= MAX_MESSAGE);

    fields.message.hint.textContent =
      length >= MAX_MESSAGE
        ? "Character limit reached — delete a few characters to keep typing."
        : "Up to 300 characters — the counter stops you at the limit.";
    fields.message.hint.classList.toggle("is-strong", length >= MAX_MESSAGE);
  }

  /* ------------------------- live wiring -------------------------- */

  // The native attribute does the heavy lifting on input events…
  fields.message.input.setAttribute("maxlength", String(MAX_MESSAGE));
  updateCounter();

  fields.message.input.addEventListener("input", () => {
    updateCounter();
    // Keep a submitted-error in sync while the user fixes the message.
    if (fields.message.wrap.classList.contains("is-invalid")) {
      validators.message(fields.message.input.value)
        ? setInvalid(fields.message, validators.message(fields.message.input.value))
        : setValid(fields.message);
    }
  });

  fields.name.input.addEventListener("input", () => {
    if (fields.name.input.value.trim() === "") {
      setNeutral(fields.name);
      return;
    }
    const error = validators.name(fields.name.input.value);
    error ? setInvalid(fields.name, error) : setValid(fields.name);
  });

  /**
   * Email is checked on every keystroke. To avoid shouting at the
   * user after the first letter, the inline error appears as soon as
   * the value contains an "@" (so it can no longer become valid by
   * appending) or once the field has been blurred or submitted.
   * The tick appears the moment the full pattern matches.
   */
  fields.email.input.addEventListener("input", () => {
    const value = fields.email.input.value;
    const error = validators.email(value);
    const committed =
      fields.email.input.dataset.touched === "true" || value.includes("@");

    if (error === null) {
      setValid(fields.email);
    } else if (value.trim() === "" || !committed) {
      setNeutral(fields.email);
    } else {
      setInvalid(fields.email, error);
    }
  });

  /**
   * Phone is numeric-only in intent, so it reports progress while the
   * user types and only shows a red error when the value cannot be
   * valid (non-digit or more than 10 digits) or after blur/submit.
   */
  fields.phone.input.addEventListener("input", () => {
    const value = fields.phone.input.value;
    const error = validators.phone(value);
    const digits = (value.match(/[0-9]/g) || []).length;
    const committed = fields.phone.input.dataset.touched === "true";

    fields.phone.hint.hidden = false;

    if (error === null) {
      fields.phone.hint.textContent = "10 of 10 digits — looks good.";
      fields.phone.hint.classList.add("is-strong");
      setValid(fields.phone);
      return;
    }

    fields.phone.hint.classList.remove("is-strong");
    fields.phone.hint.textContent =
      value === ""
        ? phoneHintDefault
        : digits > 10
          ? `${digits} digits entered — only 10 allowed.`
          : `${digits} of 10 digits entered.`;

    const impossible = /[^0-9]/.test(value) || digits > 10;
    if (value !== "" && (committed || impossible)) {
      setInvalid(fields.phone, error);
    } else {
      // Still typeable: drop any stale red state, keep the progress hint.
      setNeutral(fields.phone);
    }
  });

  // Blur commits the field: from now on errors show immediately.
  Object.values(fields).forEach((field) => {
    field.input.addEventListener("blur", () => {
      field.input.dataset.touched = "true";
      const error = validators[field.input.name](field.input.value);

      if (field.input.name === "message") {
        error ? setInvalid(field, error) : setValid(field);
        return;
      }
      if (error === null && field.input.value.trim() !== "") {
        setValid(field);
      } else if (error !== null) {
        setInvalid(field, error);
      }
    });
  });

  /* --------------------------- submit ----------------------------- */

  form.addEventListener("submit", (event) => {
    // Requirement: never reload the page on submit.
    event.preventDefault();

    let firstInvalid = null;

    Object.entries(fields).forEach(([key, field]) => {
      field.input.dataset.touched = "true";
      const error = validators[key](field.input.value);

      if (error) {
        setInvalid(field, error);
        if (!firstInvalid) firstInvalid = field.input;
      } else {
        setValid(field);
      }
    });

    if (firstInvalid) {
      status.textContent = "The form has errors. Please review the highlighted fields.";
      firstInvalid.focus();
      return;
    }

    // Valid: swap the form for the success message.
    form.hidden = true;
    successPanel.hidden = false;

    const message = successMessage.dataset.successMessage;
    if (message) successMessage.textContent = message;

    status.textContent = "Message sent successfully.";
    successPanel.scrollIntoView({ block: "nearest", behavior: "smooth" });
    successTitle.focus();
  });

  /* --------------------- reset / send another --------------------- */

  resetButton.addEventListener("click", () => {
    form.reset();
    Object.values(fields).forEach((field) => {
      setNeutral(field);
      delete field.input.dataset.touched;
    });

    fields.phone.hint.textContent = phoneHintDefault;
    fields.phone.hint.classList.remove("is-strong");
    updateCounter();

    form.hidden = false;
    successPanel.hidden = true;
    status.textContent = "";
    fields.name.input.focus();
  });
})();
