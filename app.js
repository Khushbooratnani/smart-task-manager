/**
 * ============================================================
 *  SMART TASK MANAGER — Application Logic
 *  Agent: Backend Logic Agent + Integration Agent
 *  Built with AntiGravity × Claude Code (Multi-Agent Workflow)
 * ============================================================
 */

'use strict';

/* ══════════════════════════════════════════════
   1. STATE MANAGEMENT
══════════════════════════════════════════════ */

const STORAGE_KEY = 'smarttask_v2_tasks';
const THEME_KEY   = 'smarttask_theme';

/** @type {Task[]} */
let tasks = [];

/** @type {{ status: 'all'|'pending'|'completed', priority: string, query: string }} */
let activeFilters = {
  status: 'all',
  priority: 'all',
  query: ''
};

let pendingDeleteId = null;

/**
 * @typedef {Object} Task
 * @property {string} id
 * @property {string} title
 * @property {string} notes
 * @property {'high'|'medium'|'low'} priority
 * @property {string} dueDate      — ISO date string or ''
 * @property {boolean} completed
 * @property {number} createdAt    — timestamp
 * @property {number|null} completedAt — timestamp or null
 */

/* ══════════════════════════════════════════════
   2. PERSISTENCE — LocalStorage
══════════════════════════════════════════════ */

/** Load tasks from localStorage */
function loadTasks() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    tasks = raw ? JSON.parse(raw) : [];
  } catch (e) {
    console.warn('[SmartTask] Failed to load tasks from storage:', e);
    tasks = [];
  }
}

/** Persist current tasks to localStorage */
function saveTasks() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  } catch (e) {
    console.warn('[SmartTask] Failed to save tasks:', e);
  }
}

/* ══════════════════════════════════════════════
   3. TASK CRUD OPERATIONS
══════════════════════════════════════════════ */

/**
 * Generate a unique ID
 * @returns {string}
 */
function generateId() {
  return `task_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Add a new task
 * @param {{ title: string, notes?: string, priority: string, dueDate?: string }} data
 * @returns {Task}
 */
function addTask({ title, notes = '', priority = 'medium', dueDate = '' }) {
  const task = {
    id: generateId(),
    title: title.trim(),
    notes: notes.trim(),
    priority,
    dueDate,
    completed: false,
    createdAt: Date.now(),
    completedAt: null
  };
  tasks.unshift(task);   // newest first
  saveTasks();
  return task;
}

/**
 * Toggle task completion status
 * @param {string} id
 * @returns {Task|null}
 */
function toggleTask(id) {
  const task = tasks.find(t => t.id === id);
  if (!task) return null;

  task.completed = !task.completed;
  task.completedAt = task.completed ? Date.now() : null;
  saveTasks();
  return task;
}

/**
 * Delete a task by ID
 * @param {string} id
 * @returns {boolean}
 */
function deleteTask(id) {
  const idx = tasks.findIndex(t => t.id === id);
  if (idx === -1) return false;
  tasks.splice(idx, 1);
  saveTasks();
  return true;
}

/**
 * Clear all completed tasks
 */
function clearCompleted() {
  tasks = tasks.filter(t => !t.completed);
  saveTasks();
}

/**
 * Clear all pending tasks
 */
function clearPending() {
  tasks = tasks.filter(t => t.completed);
  saveTasks();
}

/* ══════════════════════════════════════════════
   4. FILTERING & SEARCH
══════════════════════════════════════════════ */

/**
 * Apply current filters to tasks list
 * @returns {{ pending: Task[], completed: Task[] }}
 */
function getFilteredTasks() {
  let filtered = [...tasks];

  // Status filter
  if (activeFilters.status === 'pending') {
    filtered = filtered.filter(t => !t.completed);
  } else if (activeFilters.status === 'completed') {
    filtered = filtered.filter(t => t.completed);
  }

  // Priority filter
  if (activeFilters.priority !== 'all') {
    filtered = filtered.filter(t => t.priority === activeFilters.priority);
  }

  // Search query
  if (activeFilters.query.trim()) {
    const q = activeFilters.query.toLowerCase();
    filtered = filtered.filter(t =>
      t.title.toLowerCase().includes(q) ||
      t.notes.toLowerCase().includes(q)
    );
  }

  return {
    pending:   filtered.filter(t => !t.completed),
    completed: filtered.filter(t => t.completed)
  };
}

/* ══════════════════════════════════════════════
   5. UI — DOM HELPERS
══════════════════════════════════════════════ */

/**
 * Format a date string for display
 * @param {string} dateStr
 * @returns {{ text: string, overdue: boolean }}
 */
function formatDueDate(dateStr) {
  if (!dateStr) return null;
  const date  = new Date(dateStr + 'T00:00:00');
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const overdue = date < today;
  const diff    = Math.round((date - today) / 86400000);

  let text;
  if (diff === 0)        text = 'Due today';
  else if (diff === 1)   text = 'Due tomorrow';
  else if (diff === -1)  text = 'Due yesterday';
  else if (diff < 0)     text = `${Math.abs(diff)} days overdue`;
  else                   text = `Due ${date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;

  return { text, overdue };
}

/**
 * Highlight search query in text
 * @param {string} text
 * @param {string} query
 * @returns {string} HTML string
 */
function highlightText(text, query) {
  if (!query.trim()) return escapeHtml(text);
  const escaped  = escapeHtml(text);
  const escapedQ = escapeHtml(query).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return escaped.replace(new RegExp(`(${escapedQ})`, 'gi'), '<mark class="highlight">$1</mark>');
}

/**
 * Escape HTML special characters
 * @param {string} str
 * @returns {string}
 */
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/* ══════════════════════════════════════════════
   6. UI — RENDER
══════════════════════════════════════════════ */

/** Render the full task UI */
function render() {
  const { pending, completed } = getFilteredTasks();

  renderTaskList('pendingList', 'pendingEmpty', pending, false);
  renderTaskList('completedList', 'completedEmpty', completed, true);
  updateStats();
}

/**
 * Render a task list
 * @param {string} listId
 * @param {string} emptyId
 * @param {Task[]} items
 * @param {boolean} isCompleted
 */
function renderTaskList(listId, emptyId, items, isCompleted) {
  const list  = document.getElementById(listId);
  const empty = document.getElementById(emptyId);

  list.innerHTML = items.map(task => buildTaskHTML(task)).join('');

  empty.classList.toggle('visible', items.length === 0);
}

/**
 * Build HTML string for a single task
 * @param {Task} task
 * @returns {string}
 */
function buildTaskHTML(task) {
  const dueDateInfo = formatDueDate(task.dueDate);
  const query       = activeFilters.query;

  const priorityLabel = { high: '🔴 High', medium: '🟡 Medium', low: '🟢 Low' }[task.priority];

  const dueDateHTML = dueDateInfo
    ? `<span class="due-date-badge ${dueDateInfo.overdue && !task.completed ? 'overdue' : ''}">
         <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
           <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
         </svg>
         ${escapeHtml(dueDateInfo.text)}
       </span>`
    : '';

  const notesHTML = task.notes
    ? `<p class="task-note">${highlightText(task.notes, query)}</p>`
    : '';

  return `
    <li class="task-item ${task.priority} ${task.completed ? 'completed-item' : ''}"
        data-id="${escapeHtml(task.id)}"
        role="listitem">
      <input
        type="checkbox"
        class="task-checkbox"
        id="check_${escapeHtml(task.id)}"
        ${task.completed ? 'checked' : ''}
        aria-label="Mark task as ${task.completed ? 'pending' : 'complete'}"
        data-action="toggle"
        data-id="${escapeHtml(task.id)}"
      />
      <div class="task-body">
        <label class="task-title" for="check_${escapeHtml(task.id)}">
          ${highlightText(task.title, query)}
        </label>
        ${notesHTML}
        <div class="task-meta">
          <span class="priority-badge ${task.priority}">${priorityLabel}</span>
          ${dueDateHTML}
        </div>
      </div>
      <div class="task-actions" role="group" aria-label="Task actions">
        <button
          class="task-action-btn"
          data-action="delete"
          data-id="${escapeHtml(task.id)}"
          data-title="${escapeHtml(task.title)}"
          aria-label="Delete task"
          title="Delete task"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="3 6 5 6 21 6"/>
            <path d="M19 6l-1 14H6L5 6"/>
            <path d="M10 11v6M14 11v6"/>
            <path d="M9 6V4h6v2"/>
          </svg>
        </button>
      </div>
    </li>
  `;
}

/** Update counters, badges, progress bar */
function updateStats() {
  const total     = tasks.length;
  const completed = tasks.filter(t => t.completed).length;
  const pending   = total - completed;
  const pct       = total > 0 ? Math.round((completed / total) * 100) : 0;

  document.getElementById('totalCount').textContent     = total;
  document.getElementById('pendingCount').textContent   = pending;
  document.getElementById('completedCount').textContent = completed;
  document.getElementById('progressBar').style.width    = `${pct}%`;
  document.getElementById('progressLabel').textContent  = `${pct}% done`;

  // Filtered counts for badges
  const { pending: fp, completed: fc } = getFilteredTasks();
  document.getElementById('pendingBadge').textContent   = fp.length;
  document.getElementById('completedBadge').textContent = fc.length;
}

/* ══════════════════════════════════════════════
   7. UI — TOAST NOTIFICATIONS
══════════════════════════════════════════════ */

/**
 * Show a toast message
 * @param {string} message
 * @param {'info'|'success'|'error'|'warning'} type
 */
function showToast(message, type = 'info') {
  const icons = { info: 'ℹ️', success: '✅', error: '❌', warning: '⚠️' };
  const container = document.getElementById('toastContainer');

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span class="toast-icon">${icons[type]}</span><span>${escapeHtml(message)}</span>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.animation = 'toastIn 300ms cubic-bezier(0.4,0,0.2,1) reverse forwards';
    setTimeout(() => toast.remove(), 300);
  }, 3200);
}

/* ══════════════════════════════════════════════
   8. UI — MODAL
══════════════════════════════════════════════ */

/**
 * Show confirmation modal
 * @param {string} taskId
 * @param {string} taskTitle
 */
function showDeleteModal(taskId, taskTitle) {
  pendingDeleteId = taskId;
  document.getElementById('modalBody').textContent = `Delete "${taskTitle}"? This cannot be undone.`;
  const overlay = document.getElementById('modalOverlay');
  overlay.hidden = false;
  document.getElementById('modalConfirm').focus();
}

function hideModal() {
  document.getElementById('modalOverlay').hidden = true;
  pendingDeleteId = null;
}

/* ══════════════════════════════════════════════
   9. UI — THEME (DARK MODE)
══════════════════════════════════════════════ */

function loadTheme() {
  const saved = localStorage.getItem(THEME_KEY) || 'light';
  document.documentElement.setAttribute('data-theme', saved);
}

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme');
  const next    = current === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem(THEME_KEY, next);
  showToast(next === 'dark' ? '🌙 Dark mode on' : '☀️ Light mode on', 'info');
}

/* ══════════════════════════════════════════════
   10. UI — FORM HANDLING
══════════════════════════════════════════════ */

function setupForm() {
  const form      = document.getElementById('taskForm');
  const input     = document.getElementById('taskInput');
  const charCount = document.getElementById('charCount');
  const clearBtn  = document.getElementById('clearFormBtn');

  // Live char count
  input.addEventListener('input', () => {
    const len = input.value.length;
    charCount.textContent = `${len} / 120`;
    charCount.className = 'char-count' + (len > 100 ? ' danger' : len > 80 ? ' warning' : '');
  });

  // Form submit
  form.addEventListener('submit', (e) => {
    e.preventDefault();

    const title    = input.value.trim();
    const notes    = document.getElementById('taskNotes').value;
    const priority = document.getElementById('prioritySelect').value;
    const dueDate  = document.getElementById('dueDateInput').value;

    if (!title) {
      input.focus();
      input.style.borderColor = 'var(--priority-high)';
      setTimeout(() => input.style.borderColor = '', 800);
      showToast('Please enter a task title', 'warning');
      return;
    }

    addTask({ title, notes, priority, dueDate });
    resetForm();
    render();
    showToast('✨ Task added!', 'success');

    // Scroll to top of list
    document.getElementById('pendingSection').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  // Clear form
  clearBtn.addEventListener('click', resetForm);
}

function resetForm() {
  document.getElementById('taskForm').reset();
  document.getElementById('charCount').textContent = '0 / 120';
  document.getElementById('charCount').className = 'char-count';
}

/* ══════════════════════════════════════════════
   11. EVENT DELEGATION — TASK ACTIONS
══════════════════════════════════════════════ */

function setupTaskEvents() {
  // Delegate events from both task lists
  ['pendingList', 'completedList'].forEach(listId => {
    document.getElementById(listId).addEventListener('click', handleTaskClick);
    document.getElementById(listId).addEventListener('change', handleTaskChange);
  });
}

function handleTaskClick(e) {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;

  const action = btn.dataset.action;
  const id     = btn.dataset.id;

  if (action === 'delete') {
    showDeleteModal(id, btn.dataset.title);
  }
}

function handleTaskChange(e) {
  const el = e.target;
  if (el.dataset.action === 'toggle') {
    const id   = el.dataset.id;
    const task = toggleTask(id);
    if (task) {
      render();
      showToast(
        task.completed ? '✅ Task completed!' : '↩️ Task moved to pending',
        task.completed ? 'success' : 'info'
      );
    }
  }
}

/* ══════════════════════════════════════════════
   12. FILTERS & SEARCH
══════════════════════════════════════════════ */

function setupFilters() {
  // Status filter tabs
  document.querySelectorAll('.filter-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.filter-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      activeFilters.status = tab.dataset.filter;
      render();
    });
  });

  // Priority chips
  document.querySelectorAll('.priority-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('.priority-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      activeFilters.priority = chip.dataset.priority;
      render();
    });
  });

  // Search
  const searchInput = document.getElementById('searchInput');
  const searchClear = document.getElementById('searchClear');
  let searchTimer;

  searchInput.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      activeFilters.query = searchInput.value;
      searchClear.style.display = searchInput.value ? 'flex' : 'none';
      render();
    }, 200);
  });

  searchClear.addEventListener('click', () => {
    searchInput.value  = '';
    activeFilters.query = '';
    searchClear.style.display = 'none';
    searchInput.focus();
    render();
  });
}

/* ══════════════════════════════════════════════
   13. CLEAR BUTTONS
══════════════════════════════════════════════ */

function setupClearButtons() {
  document.getElementById('clearCompletedBtn').addEventListener('click', () => {
    if (tasks.filter(t => t.completed).length === 0) {
      showToast('No completed tasks to clear', 'info');
      return;
    }
    clearCompleted();
    render();
    showToast('🗑️ Cleared completed tasks', 'info');
  });

  document.getElementById('clearPendingBtn').addEventListener('click', () => {
    if (tasks.filter(t => !t.completed).length === 0) {
      showToast('No pending tasks to clear', 'info');
      return;
    }
    clearPending();
    render();
    showToast('🗑️ Cleared pending tasks', 'info');
  });
}

/* ══════════════════════════════════════════════
   14. MODAL EVENTS
══════════════════════════════════════════════ */

function setupModal() {
  document.getElementById('modalCancel').addEventListener('click', hideModal);
  document.getElementById('modalOverlay').addEventListener('click', (e) => {
    if (e.target === e.currentTarget) hideModal();
  });

  document.getElementById('modalConfirm').addEventListener('click', () => {
    if (!pendingDeleteId) return;

    // Animate out
    const item = document.querySelector(`[data-id="${pendingDeleteId}"]`);
    if (item) {
      item.classList.add('removing');
      setTimeout(() => {
        deleteTask(pendingDeleteId);
        hideModal();
        render();
        showToast('🗑️ Task deleted', 'error');
      }, 280);
    } else {
      deleteTask(pendingDeleteId);
      hideModal();
      render();
      showToast('🗑️ Task deleted', 'error');
    }
  });

  // Keyboard: Escape closes modal
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') hideModal();
  });
}

/* ══════════════════════════════════════════════
   15. KEYBOARD SHORTCUTS
══════════════════════════════════════════════ */

function setupKeyboardShortcuts() {
  document.addEventListener('keydown', (e) => {
    // Ctrl/Cmd + K → focus search
    if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
      e.preventDefault();
      document.getElementById('searchInput').focus();
    }
    // Ctrl/Cmd + Enter → submit form
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      const form = document.getElementById('taskForm');
      form.dispatchEvent(new Event('submit', { cancelable: true }));
    }
  });
}

/* ══════════════════════════════════════════════
   16. SEED DATA (first run demo)
══════════════════════════════════════════════ */

function seedDemoTasks() {
  if (tasks.length > 0) return;

  const today = new Date();
  const fmtDate = (d) => {
    const dt = new Date(today);
    dt.setDate(dt.getDate() + d);
    return dt.toISOString().split('T')[0];
  };

  const demos = [
    { title: 'Review project requirements', priority: 'high',   dueDate: fmtDate(0),  notes: 'Check all acceptance criteria before sprint start' },
    { title: 'Design task manager UI mockup', priority: 'high', dueDate: fmtDate(1),  notes: 'Use Figma for high-fidelity wireframes' },
    { title: 'Set up AntiGravity multi-agent workflow', priority: 'medium', dueDate: fmtDate(2), notes: 'Configure Planning, Frontend, Backend & Integration agents' },
    { title: 'Write unit tests for task CRUD', priority: 'medium', dueDate: fmtDate(3), notes: '' },
    { title: 'Implement dark mode toggle', priority: 'low', dueDate: fmtDate(-1), notes: 'CSS variables approach with localStorage persistence' },
  ];

  demos.forEach(d => addTask(d));

  // Mark one as completed
  if (tasks.length > 0) {
    toggleTask(tasks[tasks.length - 1].id);
  }
}

/* ══════════════════════════════════════════════
   17. INIT — Integration Agent ties it all together
══════════════════════════════════════════════ */

function init() {
  // Load persisted state
  loadTheme();
  loadTasks();

  // Seed demo data on first run
  seedDemoTasks();

  // Wire up all UI interactions
  setupForm();
  setupTaskEvents();
  setupFilters();
  setupClearButtons();
  setupModal();
  setupKeyboardShortcuts();

  // Theme toggle
  document.getElementById('themeToggle').addEventListener('click', toggleTheme);

  // Set min date for due date picker to today
  const today = new Date().toISOString().split('T')[0];
  document.getElementById('dueDateInput').setAttribute('min', today);

  // Initial render
  render();

  console.log(
    '%c🚀 SmartTask Manager\n%c Built with AntiGravity × Claude Code\n Multi-Agent Workflow: Planning → Frontend → Backend → Integration',
    'color: #6c63ff; font-size: 16px; font-weight: bold;',
    'color: #9a9db5; font-size: 12px;'
  );
}

// Boot when DOM is ready
document.addEventListener('DOMContentLoaded', init);
