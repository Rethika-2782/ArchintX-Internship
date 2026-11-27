/* TaskFlow board — plain JavaScript, native HTML5 drag and drop, no libraries. */

const STORAGE_KEY = 'taskflow.board.v1';

/* content.json is fetched at runtime. The copy below is only a fallback for
   contexts where fetch() of a local file is blocked (e.g. opening the file
   directly with file://). It mirrors content.json exactly. */
const FALLBACK_CONTENT = {
  board_name: 'TaskFlow · Sprint 24',
  columns: [
    {
      name: 'Backlog',
      tasks: [
        'Audit onboarding drop-off funnel',
        'Draft empty-state copy for Workspaces',
        'Research offline sync expectations',
        'Map keyboard shortcuts for the editor'
      ]
    },
    {
      name: 'In Progress',
      tasks: [
        'Rebuild board card component',
        'Persist board state to localStorage',
        'Tighten drag ghost feedback'
      ]
    },
    {
      name: 'In Review',
      tasks: [
        'Column header count pills',
        'Mobile stacking rules',
        'Add-task input keyboard handling'
      ]
    },
    {
      name: 'Done',
      tasks: [
        'Ship v2 color tokens',
        'Fix nested scroll on long columns',
        'Set up preview environment'
      ]
    }
  ]
};

const COLUMN_ACCENTS = ['#6366f1', '#f0a020', '#0ea5e9', '#10b981', '#ec4899', '#8b5cf6'];

const els = {
  board: document.getElementById('board'),
  boardName: document.getElementById('board-name'),
  boardSub: document.getElementById('board-sub'),
  statTasks: document.getElementById('stat-tasks'),
  statColumns: document.getElementById('stat-columns'),
  saveText: document.getElementById('save-state-text'),
  saveState: document.getElementById('save-state'),
  toast: document.getElementById('toast')
};

let state = { boardName: 'TaskFlow', columns: [] };
let drag = null;          // { taskId, fromColumnId }
let placeholder = null;   // single reusable drop marker
let renderedCounts = new Map();
let firstRenderDone = false;

/* ---------------------------------------------------------------- helpers */

function uid() {
  if (window.crypto && typeof window.crypto.randomUUID === 'function') {
    return window.crypto.randomUUID();
  }
  return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
}

function normalize(raw) {
  const columns = Array.isArray(raw && raw.columns) ? raw.columns : [];
  return {
    boardName: (raw && raw.board_name) || 'TaskFlow',
    columns: columns.map((col, index) => ({
      id: 'col-' + index,
      name: String(col && col.name != null ? col.name : 'Column ' + (index + 1)),
      tasks: (Array.isArray(col && col.tasks) ? col.tasks : []).map((task) => ({
        id: uid(),
        text: String(task && typeof task === 'object' && 'text' in task ? task.text : task)
      }))
    }))
  };
}

function isUsableState(saved) {
  return Boolean(saved && Array.isArray(saved.columns) && saved.columns.length > 0 &&
    saved.columns.every((col) => col && Array.isArray(col.tasks)));
}

function findColumn(columnId) {
  return state.columns.find((col) => col.id === columnId);
}

function findTask(taskId) {
  for (const column of state.columns) {
    const index = column.tasks.findIndex((task) => task.id === taskId);
    if (index !== -1) return { column, index };
  }
  return null;
}

/* ------------------------------------------------------------ persistence */

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      boardName: state.boardName,
      columns: state.columns,
      savedAt: Date.now()
    }));
    flashSaved('Saved just now');
  } catch (error) {
    console.warn('Could not save board state:', error);
    flashSaved('Could not save locally', true);
  }
}

let savedTimer = null;
function flashSaved(message, isError) {
  els.saveText.textContent = message;
  els.saveState.classList.toggle('is-error', Boolean(isError));
  els.saveState.classList.add('is-flash');
  clearTimeout(savedTimer);
  savedTimer = setTimeout(() => {
    els.saveState.classList.remove('is-flash');
    els.saveText.textContent = 'All changes saved locally';
  }, 2200);
}

let toastTimer = null;
function toast(message) {
  els.toast.textContent = message;
  els.toast.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.remove('is-visible'), 1800);
}

/* --------------------------------------------------------------- rendering */

function buildCard(task, column, options) {
  const card = document.createElement('article');
  card.className = 'card';
  card.draggable = true;
  card.dataset.taskId = task.id;
  card.dataset.columnId = column.id;
  card.setAttribute('tabindex', '0');
  card.setAttribute('aria-label', task.text + ' — in ' + column.name);

  if (options.enterIds && options.enterIds.has(task.id)) {
    card.classList.add('card--enter');
  } else if (options.stagger) {
    card.classList.add('card--enter');
    card.style.setProperty('--i', String(options.staggerIndex || 0));
  }
  if (options.landId === task.id) card.classList.add('card--landed');

  const text = document.createElement('p');
  text.className = 'card__text';
  text.textContent = task.text;

  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'card__delete';
  remove.dataset.action = 'delete';
  remove.setAttribute('aria-label', 'Delete task: ' + task.text);
  remove.innerHTML = '&times;';

  card.append(text, remove);
  return card;
}

function buildColumn(column, index, options) {
  const section = document.createElement('section');
  section.className = 'column';
  section.dataset.columnId = column.id;
  section.style.setProperty('--accent', COLUMN_ACCENTS[index % COLUMN_ACCENTS.length]);

  const head = document.createElement('header');
  head.className = 'column__head';
  head.innerHTML =
    '<span class="column__dot" aria-hidden="true"></span>' +
    '<h2 class="column__title"></h2>' +
    '<span class="column__count"></span>';
  head.querySelector('.column__title').textContent = column.name;
  head.querySelector('.column__count').textContent = String(column.tasks.length);

  const list = document.createElement('div');
  list.className = 'column__list';
  list.dataset.columnId = column.id;
  list.setAttribute('role', 'list');

  if (column.tasks.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'column__empty';
    empty.textContent = 'Drop tasks here';
    list.append(empty);
  } else {
    column.tasks.forEach((task, taskIndex) => {
      const card = buildCard(task, column, {
        enterIds: options.enterIds,
        landId: options.landId,
        stagger: options.stagger,
        staggerIndex: taskIndex
      });
      card.setAttribute('role', 'listitem');
      list.append(card);
    });
  }

  const form = document.createElement('form');
  form.className = 'column__add';
  form.dataset.columnId = column.id;
  form.innerHTML =
    '<span class="column__plus" aria-hidden="true">+</span>' +
    '<input type="text" name="task" autocomplete="off" maxlength="160" ' +
    'placeholder="Add a task…" aria-label="Add a task to ' + column.name.replace(/"/g, '&quot;') + '" />';

  section.append(head, list, form);
  return section;
}

function updateBoardMeta() {
  const total = state.columns.reduce((sum, col) => sum + col.tasks.length, 0);
  els.statTasks.textContent = String(total);
  els.statColumns.textContent = String(state.columns.length);
  els.boardSub.textContent =
    total + (total === 1 ? ' task across ' : ' tasks across ') +
    state.columns.length + (state.columns.length === 1 ? ' column' : ' columns') +
    ' · drag to reorganise';
}

function render(options = {}) {
  const stagger = !firstRenderDone;
  els.boardName.textContent = state.boardName;

  if (stagger) els.board.classList.add('is-initial');
  els.board.replaceChildren(
    ...state.columns.map((column, index) =>
      buildColumn(column, index, {
        enterIds: options.enterIds || null,
        landId: options.landId || null,
        stagger
      })
    )
  );

  // Pop the count pill of any column whose task count changed.
  state.columns.forEach((column) => {
    const pill = els.board.querySelector(
      '.column[data-column-id="' + column.id + '"] .column__count'
    );
    const previous = renderedCounts.get(column.id);
    if (pill && previous !== undefined && previous !== column.tasks.length) {
      pill.classList.add('is-bumped');
    }
  });
  renderedCounts = new Map(state.columns.map((column) => [column.id, column.tasks.length]));

  if (stagger) {
    firstRenderDone = true;
    setTimeout(() => els.board.classList.remove('is-initial'), 900);
  }

  updateBoardMeta();
  document.title = state.boardName + ' — TaskFlow';
}

/* ------------------------------------------------------- board mutations */

function moveTask(taskId, toColumnId, beforeTaskId) {
  const source = findTask(taskId);
  const target = findColumn(toColumnId);
  if (!source || !target) return false;

  const [task] = source.column.tasks.splice(source.index, 1);
  let insertAt = target.tasks.length;
  if (beforeTaskId) {
    const at = target.tasks.findIndex((item) => item.id === beforeTaskId);
    if (at !== -1) insertAt = at;
  }
  target.tasks.splice(insertAt, 0, task);
  return true;
}

function addTask(columnId, text) {
  const column = findColumn(columnId);
  const value = text.trim();
  if (!column || !value) return false;
  const task = { id: uid(), text: value };
  column.tasks.push(task);
  save();
  render({ enterIds: new Set([task.id]) });
  const input = els.board.querySelector(
    '.column[data-column-id="' + columnId + '"] input[name="task"]'
  );
  if (input) input.focus();
  toast('Task added to ' + column.name);
  return true;
}

function deleteTask(taskId) {
  const found = findTask(taskId);
  if (!found) return;
  found.column.tasks.splice(found.index, 1);
  save();
  render();
  toast('Task deleted');
}

/* ----------------------------------------------------- drag helper pieces */

function ensurePlaceholder() {
  if (!placeholder) {
    placeholder = document.createElement('div');
    placeholder.className = 'drop-slot';
    placeholder.setAttribute('aria-hidden', 'true');
  }
  return placeholder;
}

function removePlaceholder() {
  if (placeholder && placeholder.parentNode) placeholder.parentNode.removeChild(placeholder);
}

function clearDropHints() {
  removePlaceholder();
  els.board.querySelectorAll('.column.is-over').forEach((el) => el.classList.remove('is-over'));
}

function insertIndexOf(list, clientY) {
  const cards = [...list.querySelectorAll('.card:not(.is-dragging)')];
  for (const card of cards) {
    const box = card.getBoundingClientRect();
    if (clientY < box.top + box.height / 2) return card;
  }
  return null;
}

/* -------------------------------------------------------- HTML5 DnD setup */

els.board.addEventListener('dragstart', (event) => {
  const card = event.target.closest('.card');
  if (!card) return;
  drag = { taskId: card.dataset.taskId, fromColumnId: card.dataset.columnId };

  card.classList.add('is-dragging');
  els.board.classList.add('is-dragging');
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', card.dataset.taskId);
  }
});

els.board.addEventListener('dragend', () => {
  const wasCancelled = Boolean(drag);
  els.board.querySelectorAll('.card.is-dragging').forEach((el) => el.classList.remove('is-dragging'));
  els.board.classList.remove('is-dragging');
  clearDropHints();
  drag = null;
  // A cancelled drag never fired drop, so re-render to restore empty states.
  if (wasCancelled) render();
});

els.board.addEventListener('dragover', (event) => {
  if (!drag) return;
  const list = event.target.closest('.column__list');
  if (!list) return;

  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';

  const column = list.closest('.column');
  els.board.querySelectorAll('.column.is-over').forEach((el) => {
    if (el !== column) el.classList.remove('is-over');
  });
  column.classList.add('is-over');

  const empty = list.querySelector('.column__empty');
  if (empty) empty.remove();

  const slot = ensurePlaceholder();
  const before = insertIndexOf(list, event.clientY);
  if (before) list.insertBefore(slot, before);
  else list.append(slot);
});

els.board.addEventListener('dragleave', (event) => {
  const column = event.target.closest('.column');
  if (!column) return;
  const next = event.relatedTarget;
  if (next && column.contains(next)) return;
  column.classList.remove('is-over');
});

els.board.addEventListener('drop', (event) => {
  if (!drag) return;
  const list = event.target.closest('.column__list');
  if (!list) return;

  event.preventDefault();
  const toColumnId = list.dataset.columnId;
  const beforeCard = placeholder && placeholder.parentNode === list
    ? placeholder.nextElementSibling
    : null;
  const beforeTaskId = beforeCard && beforeCard.classList.contains('card')
    ? beforeCard.dataset.taskId
    : null;

  const movedId = drag.taskId;
  moveTask(movedId, toColumnId, beforeTaskId);
  drag = null;
  els.board.classList.remove('is-dragging');
  clearDropHints();
  save();
  render({ landId: movedId });
});

/* ------------------------------------------- touch drag fallback (phones) */

let touchDrag = null;

els.board.addEventListener('pointerdown', (event) => {
  if (event.pointerType !== 'touch' && event.pointerType !== 'pen') return;
  const card = event.target.closest('.card');
  if (!card || event.target.closest('[data-action="delete"]')) return;

  const startX = event.clientX;
  const startY = event.clientY;
  const timer = setTimeout(() => {
    const box = card.getBoundingClientRect();
    const ghost = card.cloneNode(true);
    ghost.classList.add('drag-ghost');
    ghost.style.width = box.width + 'px';
    document.body.append(ghost);

    card.classList.add('is-dragging');
    touchDrag = {
      taskId: card.dataset.taskId,
      ghost,
      offsetX: startX - box.left,
      offsetY: startY - box.top,
      card
    };
    moveGhost(startX, startY);
    if (navigator.vibrate) navigator.vibrate(8);
  }, 180);

  const cancel = () => {
    clearTimeout(timer);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', cancel);
  };

  const onMove = (moveEvent) => {
    if (!touchDrag) {
      if (Math.abs(moveEvent.clientX - startX) > 10 || Math.abs(moveEvent.clientY - startY) > 10) cancel();
      return;
    }
    moveEvent.preventDefault();
    moveGhost(moveEvent.clientX, moveEvent.clientY);
    highlightTarget(moveEvent.clientX, moveEvent.clientY);
  };

  const onUp = (upEvent) => {
    clearTimeout(timer);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', cancel);
    if (!touchDrag) return;

    const current = touchDrag;
    touchDrag = null;
    current.ghost.remove();
    current.card.classList.remove('is-dragging');
    els.board.classList.remove('is-dragging');
    clearDropHints();

    const target = document.elementFromPoint(upEvent.clientX, upEvent.clientY);
    const list = target && target.closest ? target.closest('.column__list') : null;
    if (!list) { render(); return; }

    const before = insertIndexOf(list, upEvent.clientY);
    moveTask(current.taskId, list.dataset.columnId, before ? before.dataset.taskId : null);
    save();
    render({ landId: current.taskId });
  };

  window.addEventListener('pointermove', onMove, { passive: false });
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', cancel);
});

function moveGhost(x, y) {
  if (!touchDrag) return;
  touchDrag.ghost.style.transform =
    'translate(' + (x - touchDrag.offsetX) + 'px,' + (y - touchDrag.offsetY) + 'px)';
}

function highlightTarget(x, y) {
  const under = document.elementFromPoint(x, y);
  const list = under && under.closest ? under.closest('.column__list') : null;
  els.board.querySelectorAll('.column.is-over').forEach((el) => el.classList.remove('is-over'));
  if (!list) return;

  list.closest('.column').classList.add('is-over');
  const empty = list.querySelector('.column__empty');
  if (empty) empty.remove();
  const slot = ensurePlaceholder();
  const before = insertIndexOf(list, y);
  if (before) list.insertBefore(slot, before);
  else list.append(slot);
}

/* --------------------------------------------------------- click handling */

els.board.addEventListener('click', (event) => {
  const button = event.target.closest('[data-action="delete"]');
  if (!button) return;
  const card = button.closest('.card');
  if (!card || card.classList.contains('is-removing')) return;

  const taskId = card.dataset.taskId;
  card.classList.add('is-removing');
  // Let the card animate out, then remove it from state and storage.
  window.setTimeout(() => deleteTask(taskId), 170);
});

els.board.addEventListener('submit', (event) => {
  const form = event.target.closest('.column__add');
  if (!form) return;
  event.preventDefault();
  const input = form.querySelector('input[name="task"]');
  addTask(form.dataset.columnId, input.value);
  input.value = '';
});

/* ------------------------------------------------------------- bootstrap */

async function loadContent() {
  try {
    const response = await fetch('content.json', { cache: 'no-store' });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    return await response.json();
  } catch (error) {
    console.warn('content.json could not be fetched, using the built-in copy.', error);
    return FALLBACK_CONTENT;
  }
}

async function init() {
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
  } catch (error) {
    console.warn('Stored board state was unreadable and has been ignored.', error);
  }

  if (isUsableState(saved)) {
    state = { boardName: saved.boardName || 'TaskFlow', columns: saved.columns };
  } else {
    state = normalize(await loadContent());
  }

  render();
  if (isUsableState(saved)) flashSaved('Restored your last board');
}

init();
