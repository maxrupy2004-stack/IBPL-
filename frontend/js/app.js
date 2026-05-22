// ── Utility: Toast Notification ────────────────────────────────────────────
function showToast(msg, type = 'success') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = `toast ${type} show`;
  setTimeout(() => t.classList.remove('show'), 3000);
}

// ── Utility: Format date ───────────────────────────────────────────────────
function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function isOverdue(dateStr) {
  if (!dateStr) return false;
  return new Date(dateStr + 'T00:00:00') < new Date(new Date().toDateString());
}

// ── SPA Router ─────────────────────────────────────────────────────────────
let currentPage = 'dashboard';

function navigate(page) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  const pageEl = document.getElementById(`page-${page}`);
  const navEl = document.getElementById(`nav-${page}`);
  if (pageEl) pageEl.classList.add('active');
  if (navEl) navEl.classList.add('active');
  currentPage = page;
  loadPage(page);
  // close sidebar on mobile
  document.getElementById('sidebar').classList.remove('open');
}

async function loadPage(page) {
  switch (page) {
    case 'dashboard': await loadDashboard(); break;
    case 'subjects': await loadSubjects(); break;
    case 'tasks': await loadTasks(); break;
    case 'schedule': await loadSchedule(); break;
    case 'timer': await loadTimer(); break;
    case 'progress': await loadProgress(); break;
  }
}

// ── Nav Events ─────────────────────────────────────────────────────────────
document.querySelectorAll('.nav-item').forEach(item => {
  item.addEventListener('click', e => {
    e.preventDefault();
    navigate(item.dataset.page);
  });
});

document.querySelectorAll('.card-link').forEach(link => {
  link.addEventListener('click', e => {
    e.preventDefault();
    navigate(link.dataset.page);
  });
});

document.getElementById('hamburger').addEventListener('click', () => {
  document.getElementById('sidebar').classList.toggle('open');
});

// ── DASHBOARD ──────────────────────────────────────────────────────────────
async function loadDashboard() {
  const now = new Date();
  const hour = now.getHours();
  const greet = hour < 12 ? 'Morning' : hour < 17 ? 'Afternoon' : 'Evening';
  document.getElementById('greeting-time').textContent = greet;
  document.getElementById('today-date').textContent = now.toLocaleDateString('en-IN', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
  });

  try {
    const stats = await api.getStats();
    document.getElementById('stat-total-val').textContent = stats.total_tasks;
    document.getElementById('stat-completed-val').textContent = stats.completed_tasks;
    document.getElementById('stat-due-val').textContent = stats.due_today;
    document.getElementById('stat-hours-val').textContent = stats.total_study_hours;
    document.getElementById('sidebar-streak').textContent = stats.streak_days;

    // Progress ring
    const pct = stats.completion_rate;
    document.getElementById('progress-pct-label').textContent = pct + '%';
    document.getElementById('ring-pct').textContent = pct + '%';
    const ring = document.getElementById('main-progress-ring');
    const circumference = 2 * Math.PI * 50;
    ring.style.strokeDashoffset = circumference - (pct / 100) * circumference;

    // Bar chart
    renderBarChart('chart-bars', 'chart-labels', stats.week_study_data);
  } catch (e) {
    console.error('Stats error:', e);
  }

  // Today's tasks
  try {
    const today = new Date().toISOString().slice(0, 10);
    const tasks = await api.getTasks();
    const todayTasks = tasks.filter(t => t.due_date === today && t.status !== 'completed');
    const list = document.getElementById('today-tasks-list');
    if (todayTasks.length === 0) {
      list.innerHTML = '<div class="empty-state-mini">No tasks due today! 🎉</div>';
    } else {
      list.innerHTML = todayTasks.slice(0, 5).map(t => `
        <div class="task-mini-item">
          <div class="task-mini-dot" style="background:${t.subject_color || '#7c3aed'}"></div>
          <span class="task-mini-title">${t.title}</span>
          <span class="priority-badge ${t.priority}">${t.priority}</span>
        </div>`).join('');
    }
    // Update pending badge
    const pending = tasks.filter(t => t.status === 'pending').length;
    document.getElementById('pending-badge').textContent = pending;
  } catch (e) {
    console.error('Tasks error:', e);
  }
}

function renderBarChart(barsId, labelsId, data) {
  const barsEl = document.getElementById(barsId);
  const labelsEl = document.getElementById(labelsId);
  if (!barsEl || !data) return;
  const max = Math.max(...data.map(d => d.minutes), 1);
  barsEl.innerHTML = data.map(d => {
    const h = Math.max((d.minutes / max) * 140, 4);
    return `<div class="chart-bar-wrap">
      <span class="chart-bar-val">${d.minutes > 0 ? Math.round(d.minutes) + 'm' : ''}</span>
      <div class="chart-bar" style="height:${h}px" title="${d.minutes} min"></div>
    </div>`;
  }).join('');
  if (labelsEl) {
    labelsEl.innerHTML = data.map(d =>
      `<span class="chart-label">${d.date}</span>`
    ).join('');
  }
}

document.getElementById('quick-add-task-btn').addEventListener('click', () => openTaskModal());

// ── SUBJECTS ───────────────────────────────────────────────────────────────
const COLOR_SWATCHES = ['#7c3aed','#06b6d4','#10b981','#f59e0b','#ef4444','#ec4899','#8b5cf6','#14b8a6','#f97316','#6366f1'];
const SUBJECT_ICONS = ['📚','📐','⚛️','💻','📖','🔬','🗺️','🎨','🎵','🏃','📊','🧪','🌍','🔭'];

let subjects = [];
let editingSubjectId = null;

function initSubjectModal() {
  // Color swatches
  const sw = document.getElementById('color-swatches');
  sw.innerHTML = COLOR_SWATCHES.map(c =>
    `<div class="color-swatch" style="background:${c}" data-color="${c}"></div>`
  ).join('');
  sw.querySelectorAll('.color-swatch').forEach(s => {
    s.addEventListener('click', () => {
      sw.querySelectorAll('.color-swatch').forEach(x => x.classList.remove('active'));
      s.classList.add('active');
      document.getElementById('subject-color').value = s.dataset.color;
    });
  });

  // Icon picker
  const ip = document.getElementById('icon-picker');
  ip.innerHTML = SUBJECT_ICONS.map(ic =>
    `<button type="button" class="icon-option" data-icon="${ic}">${ic}</button>`
  ).join('');
  ip.querySelectorAll('.icon-option').forEach(btn => {
    btn.addEventListener('click', () => {
      ip.querySelectorAll('.icon-option').forEach(x => x.classList.remove('active'));
      btn.classList.add('active');
    });
  });
}

function openSubjectModal(subject = null) {
  editingSubjectId = subject ? subject.id : null;
  document.getElementById('subject-modal-title').textContent = subject ? 'Edit Subject' : 'Add Subject';
  document.getElementById('subject-name').value = subject ? subject.name : '';
  document.getElementById('subject-color').value = subject ? subject.color : '#7c3aed';
  document.getElementById('subject-edit-id').value = subject ? subject.id : '';

  // Reset icon picker
  const ip = document.getElementById('icon-picker');
  ip.querySelectorAll('.icon-option').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.icon === (subject ? subject.icon : '📚'));
  });

  document.getElementById('subject-modal').classList.add('open');
  document.getElementById('subject-name').focus();
}

function closeSubjectModal() {
  document.getElementById('subject-modal').classList.remove('open');
}

async function loadSubjects() {
  const grid = document.getElementById('subjects-grid');
  grid.innerHTML = '<div class="loading-spinner">Loading...</div>';
  try {
    subjects = await api.getSubjects();
    if (subjects.length === 0) {
      grid.innerHTML = `<div class="empty-state">
        <div class="empty-state-icon">📚</div>
        <h3>No subjects yet</h3>
        <p>Add your first subject to get started!</p>
      </div>`;
      return;
    }
    grid.innerHTML = subjects.map(s => {
      const pct = s.task_count > 0 ? Math.round((s.completed_count / s.task_count) * 100) : 0;
      return `<div class="subject-card" style="--subject-color:${s.color}">
        <div class="subject-icon">${s.icon}</div>
        <div class="subject-name">${s.name}</div>
        <div class="subject-stats">${s.completed_count}/${s.task_count} tasks complete</div>
        <div class="subject-progress-bar-wrap">
          <div class="subject-progress-bar" style="width:${pct}%"></div>
        </div>
        <div class="subject-actions">
          <button class="subject-btn" onclick="openSubjectModal(subjects.find(x=>x.id===${s.id}))">✏️ Edit</button>
          <button class="subject-btn danger" onclick="deleteSubject(${s.id})">🗑️ Delete</button>
        </div>
      </div>`;
    }).join('');
  } catch (e) {
    grid.innerHTML = '<div class="empty-state"><p>Failed to load subjects</p></div>';
  }
}

async function deleteSubject(id) {
  if (!confirm('Delete this subject? All linked tasks will also be removed.')) return;
  try {
    await api.deleteSubject(id);
    showToast('Subject deleted', 'success');
    loadSubjects();
  } catch (e) {
    showToast('Delete failed', 'error');
  }
}

document.getElementById('add-subject-btn').addEventListener('click', () => openSubjectModal());
document.getElementById('subject-modal-close').addEventListener('click', closeSubjectModal);
document.getElementById('subject-cancel-btn').addEventListener('click', closeSubjectModal);
document.getElementById('subject-modal').addEventListener('click', e => {
  if (e.target === e.currentTarget) closeSubjectModal();
});

document.getElementById('subject-form').addEventListener('submit', async e => {
  e.preventDefault();
  const icon = document.querySelector('#icon-picker .icon-option.active')?.dataset.icon || '📚';
  const data = {
    name: document.getElementById('subject-name').value.trim(),
    color: document.getElementById('subject-color').value,
    icon
  };
  try {
    if (editingSubjectId) {
      await api.updateSubject(editingSubjectId, data);
      showToast('Subject updated!', 'success');
    } else {
      await api.createSubject(data);
      showToast('Subject added!', 'success');
    }
    closeSubjectModal();
    loadSubjects();
  } catch (e) {
    showToast('Error saving subject', 'error');
  }
});

// ── TASKS ──────────────────────────────────────────────────────────────────
let editingTaskId = null;

async function populateSubjectDropdowns() {
  try {
    const subs = await api.getSubjects();
    const opts = `<option value="">None</option>` + subs.map(s =>
      `<option value="${s.id}">${s.icon} ${s.name}</option>`
    ).join('');
    document.getElementById('task-subject').innerHTML = opts;
    document.getElementById('filter-subject').innerHTML =
      `<option value="">All Subjects</option>` + subs.map(s =>
        `<option value="${s.id}">${s.icon} ${s.name}</option>`
      ).join('');
    document.getElementById('block-subject').innerHTML = opts;
    document.getElementById('timer-subject-select').innerHTML =
      `<option value="">-- Select Subject --</option>` + subs.map(s =>
        `<option value="${s.id}">${s.icon} ${s.name}</option>`
      ).join('');
  } catch (e) {}
}

function openTaskModal(task = null) {
  editingTaskId = task ? task.id : null;
  document.getElementById('task-modal-title').textContent = task ? 'Edit Task' : 'Add Task';
  document.getElementById('task-title').value = task ? task.title : '';
  document.getElementById('task-notes').value = task ? task.notes : '';
  document.getElementById('task-due-date').value = task ? (task.due_date || '') : '';
  document.getElementById('task-priority').value = task ? task.priority : 'medium';
  document.getElementById('task-status').value = task ? task.status : 'pending';
  // Set subject
  setTimeout(() => {
    if (task && task.subject_id) {
      document.getElementById('task-subject').value = task.subject_id;
    } else {
      document.getElementById('task-subject').value = '';
    }
  }, 50);
  document.getElementById('task-modal').classList.add('open');
  document.getElementById('task-title').focus();
}

function closeTaskModal() {
  document.getElementById('task-modal').classList.remove('open');
}

async function loadTasks() {
  await populateSubjectDropdowns();
  const filters = {};
  const fs = document.getElementById('filter-subject').value;
  const fp = document.getElementById('filter-priority').value;
  const fst = document.getElementById('filter-status').value;
  if (fs) filters.subject_id = fs;
  if (fp) filters.priority = fp;
  if (fst) filters.status = fst;

  const list = document.getElementById('tasks-list');
  list.innerHTML = '<div class="loading-spinner">Loading...</div>';
  try {
    const tasks = await api.getTasks(filters);
    const pending = tasks.filter(t => t.status === 'pending').length;
    document.getElementById('pending-badge').textContent = pending;

    if (tasks.length === 0) {
      list.innerHTML = `<div class="empty-state">
        <div class="empty-state-icon">✅</div>
        <h3>No tasks found</h3>
        <p>Add your first task to start tracking!</p>
      </div>`;
      return;
    }
    list.innerHTML = tasks.map(t => {
      const checked = t.status === 'completed';
      const overdue = isOverdue(t.due_date) && !checked;
      return `<div class="task-card ${checked ? 'completed' : ''}" data-id="${t.id}">
        <div class="task-check ${checked ? 'checked' : ''}" onclick="toggleTaskComplete(${t.id}, '${t.status}')"></div>
        <div class="task-info">
          <div class="task-title">${t.title}</div>
          <div class="task-meta">
            ${t.subject_name ? `<span class="task-subject-tag" style="color:${t.subject_color}">${t.subject_name}</span>` : ''}
            ${t.due_date ? `<span class="task-due ${overdue ? 'overdue' : ''}">${overdue ? '⚠️ ' : '📅 '}${formatDate(t.due_date)}</span>` : ''}
            <span class="priority-badge ${t.priority}">${t.priority}</span>
          </div>
          ${t.notes ? `<div style="font-size:12px;color:var(--text-muted);margin-top:4px">${t.notes}</div>` : ''}
        </div>
        <div class="task-actions">
          <button class="icon-btn" onclick='openTaskModal(${JSON.stringify(t)})' title="Edit">✏️</button>
          <button class="icon-btn delete" onclick="deleteTask(${t.id})" title="Delete">🗑️</button>
        </div>
      </div>`;
    }).join('');
  } catch (e) {
    list.innerHTML = '<div class="empty-state"><p>Failed to load tasks</p></div>';
  }
}

async function toggleTaskComplete(id, currentStatus) {
  const newStatus = currentStatus === 'completed' ? 'pending' : 'completed';
  try {
    await api.updateTask(id, { status: newStatus });
    loadTasks();
    if (currentPage === 'dashboard') loadDashboard();
  } catch (e) {
    showToast('Update failed', 'error');
  }
}

async function deleteTask(id) {
  if (!confirm('Delete this task?')) return;
  try {
    await api.deleteTask(id);
    showToast('Task deleted', 'success');
    loadTasks();
  } catch (e) {
    showToast('Delete failed', 'error');
  }
}

document.getElementById('add-task-btn').addEventListener('click', () => openTaskModal());
document.getElementById('task-modal-close').addEventListener('click', closeTaskModal);
document.getElementById('task-cancel-btn').addEventListener('click', closeTaskModal);
document.getElementById('task-modal').addEventListener('click', e => {
  if (e.target === e.currentTarget) closeTaskModal();
});

document.getElementById('task-form').addEventListener('submit', async e => {
  e.preventDefault();
  const data = {
    title: document.getElementById('task-title').value.trim(),
    notes: document.getElementById('task-notes').value.trim(),
    subject_id: document.getElementById('task-subject').value || null,
    due_date: document.getElementById('task-due-date').value || null,
    priority: document.getElementById('task-priority').value,
    status: document.getElementById('task-status').value,
  };
  try {
    if (editingTaskId) {
      await api.updateTask(editingTaskId, data);
      showToast('Task updated!', 'success');
    } else {
      await api.createTask(data);
      showToast('Task added!', 'success');
    }
    closeTaskModal();
    loadTasks();
  } catch (e) {
    showToast('Error saving task', 'error');
  }
});

['filter-subject','filter-priority','filter-status'].forEach(id => {
  document.getElementById(id).addEventListener('change', loadTasks);
});
document.getElementById('clear-filters-btn').addEventListener('click', () => {
  document.getElementById('filter-subject').value = '';
  document.getElementById('filter-priority').value = '';
  document.getElementById('filter-status').value = '';
  loadTasks();
});

// ── SCHEDULE ───────────────────────────────────────────────────────────────
const DAYS = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const HOURS = Array.from({length: 16}, (_, i) => i + 7); // 7am - 10pm

async function loadSchedule() {
  await populateSubjectDropdowns();
  const grid = document.getElementById('schedule-grid');
  try {
    const blocks = await api.getSchedule();
    let html = `<div class="schedule-header"></div>`;
    DAYS.forEach(d => html += `<div class="schedule-header">${d}</div>`);

    HOURS.forEach(h => {
      const label = h === 12 ? '12 PM' : h < 12 ? `${h} AM` : `${h-12} PM`;
      html += `<div class="schedule-hour-label">${label}</div>`;
      DAYS.forEach((_, di) => {
        const cellBlocks = blocks.filter(b => b.day_of_week === di && b.start_hour <= h && b.end_hour > h);
        const isTop = blocks.filter(b => b.day_of_week === di && b.start_hour === h);
        html += `<div class="schedule-cell" onclick="openScheduleModal(${di}, ${h})">`;
        isTop.forEach(b => {
          const span = (b.end_hour - b.start_hour) * 44;
          html += `<div class="schedule-block" style="background:${b.subject_color};height:${span}px;top:0">
            <span>${b.subject_name || b.label}</span>
            <button class="schedule-block-del" onclick="event.stopPropagation();deleteBlock(${b.id})">✕</button>
          </div>`;
        });
        html += `</div>`;
      });
    });
    grid.innerHTML = html;
  } catch (e) {
    grid.innerHTML = '<div style="padding:20px;color:var(--text-muted)">Failed to load schedule</div>';
  }
}

function openScheduleModal(day = 0, hour = 9) {
  document.getElementById('block-day').value = day;
  document.getElementById('block-start').value = hour;
  document.getElementById('block-end').value = hour + 1;
  document.getElementById('schedule-modal').classList.add('open');
}

function closeScheduleModal() {
  document.getElementById('schedule-modal').classList.remove('open');
}

async function deleteBlock(id) {
  try {
    await api.deleteScheduleBlock(id);
    showToast('Block removed', 'success');
    loadSchedule();
  } catch (e) {
    showToast('Delete failed', 'error');
  }
}

document.getElementById('add-block-btn').addEventListener('click', () => openScheduleModal());
document.getElementById('schedule-modal-close').addEventListener('click', closeScheduleModal);
document.getElementById('schedule-cancel-btn').addEventListener('click', closeScheduleModal);
document.getElementById('schedule-modal').addEventListener('click', e => {
  if (e.target === e.currentTarget) closeScheduleModal();
});

document.getElementById('schedule-form').addEventListener('submit', async e => {
  e.preventDefault();
  const start = parseInt(document.getElementById('block-start').value);
  const end = parseInt(document.getElementById('block-end').value);
  if (end <= start) { showToast('End hour must be after start hour', 'error'); return; }
  const data = {
    subject_id: document.getElementById('block-subject').value || null,
    day_of_week: parseInt(document.getElementById('block-day').value),
    start_hour: start,
    end_hour: end,
    label: document.getElementById('block-label').value.trim()
  };
  try {
    await api.createScheduleBlock(data);
    showToast('Study block added!', 'success');
    closeScheduleModal();
    loadSchedule();
  } catch (e) {
    showToast('Error adding block', 'error');
  }
});

// ── POMODORO TIMER ─────────────────────────────────────────────────────────
let timerInterval = null;
let timerRunning = false;
let timerSeconds = 25 * 60;
let timerTotalSeconds = 25 * 60;
let timerPhase = 'focus';
let sessionCount = 0;

function updateTimerDisplay() {
  const m = Math.floor(timerSeconds / 60).toString().padStart(2, '0');
  const s = (timerSeconds % 60).toString().padStart(2, '0');
  document.getElementById('timer-digits').textContent = `${m}:${s}`;

  const circumference = 628;
  const progress = timerSeconds / timerTotalSeconds;
  document.getElementById('timer-ring').style.strokeDashoffset = circumference * (1 - progress);
}

function setTimerMode(minutes, phase) {
  clearInterval(timerInterval);
  timerRunning = false;
  timerSeconds = minutes * 60;
  timerTotalSeconds = minutes * 60;
  timerPhase = phase;
  document.getElementById('timer-start-btn').textContent = '▶ Start';
  document.getElementById('timer-phase').textContent =
    phase === 'focus' ? 'Focus Time' : phase === 'short' ? 'Short Break' : 'Long Break';
  const ring = document.getElementById('timer-ring');
  ring.classList.toggle('break', phase !== 'focus');
  updateTimerDisplay();
}

document.querySelectorAll('.timer-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.timer-tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    const dur = parseInt(tab.dataset.duration);
    const phase = dur === 25 ? 'focus' : dur === 5 ? 'short' : 'long';
    setTimerMode(dur, phase);
  });
});

document.getElementById('timer-start-btn').addEventListener('click', () => {
  if (timerRunning) {
    clearInterval(timerInterval);
    timerRunning = false;
    document.getElementById('timer-start-btn').textContent = '▶ Start';
  } else {
    timerRunning = true;
    document.getElementById('timer-start-btn').textContent = '⏸ Pause';
    timerInterval = setInterval(async () => {
      timerSeconds--;
      updateTimerDisplay();
      if (timerSeconds <= 0) {
        clearInterval(timerInterval);
        timerRunning = false;
        document.getElementById('timer-start-btn').textContent = '▶ Start';
        if (timerPhase === 'focus') {
          sessionCount++;
          document.getElementById('sessions-today').textContent = sessionCount;
          const subjectId = document.getElementById('timer-subject-select').value;
          try {
            await api.logSession({
              subject_id: subjectId || null,
              duration_minutes: Math.round(timerTotalSeconds / 60)
            });
            showToast('🎉 Session complete! Great work!', 'success');
            loadTimerSessions();
          } catch (e) {}
        } else {
          showToast('Break over! Back to studying 📚', 'success');
        }
      }
    }, 1000);
  }
});

document.getElementById('timer-reset-btn').addEventListener('click', () => {
  clearInterval(timerInterval);
  timerRunning = false;
  timerSeconds = timerTotalSeconds;
  document.getElementById('timer-start-btn').textContent = '▶ Start';
  updateTimerDisplay();
});

document.getElementById('timer-skip-btn').addEventListener('click', () => {
  clearInterval(timerInterval);
  timerRunning = false;
  timerSeconds = 0;
  document.getElementById('timer-start-btn').textContent = '▶ Start';
  updateTimerDisplay();
});

async function loadTimerSessions() {
  const list = document.getElementById('sessions-list');
  try {
    const sessions = await api.getSessions();
    if (sessions.length === 0) {
      list.innerHTML = '<div class="empty-state-mini">No sessions yet. Start focusing! 🚀</div>';
      return;
    }
    list.innerHTML = sessions.slice(0, 10).map(s => {
      const d = new Date(s.completed_at);
      const timeStr = d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
      const dateStr = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
      return `<div class="session-item">
        <span class="session-icon">🍅</span>
        <div class="session-info">
          <div class="session-subject">${s.subject_name || 'General Study'}</div>
          <div class="session-time">${dateStr} at ${timeStr}</div>
        </div>
        <span class="session-dur">${s.duration_minutes}m</span>
      </div>`;
    }).join('');
  } catch (e) {
    list.innerHTML = '<div class="empty-state-mini">Failed to load sessions</div>';
  }
}

async function loadTimer() {
  await populateSubjectDropdowns();
  await loadTimerSessions();
}

// ── PROGRESS ───────────────────────────────────────────────────────────────
async function loadProgress() {
  try {
    const stats = await api.getStats();
    document.getElementById('streak-big').textContent = stats.streak_days;
    document.getElementById('sidebar-streak').textContent = stats.streak_days;
    document.getElementById('total-hours-big').textContent = stats.total_study_hours;
    document.getElementById('completion-rate-big').textContent = stats.completion_rate + '%';
    document.getElementById('completion-msg').textContent =
      `${stats.completed_tasks} of ${stats.total_tasks} tasks done`;
    const msg = stats.streak_days === 0 ? 'Start your first session!' :
      stats.streak_days === 1 ? 'Great start! Keep it up! 💪' :
      stats.streak_days < 7 ? `${stats.streak_days} days strong! 🔥` :
      `Amazing ${stats.streak_days}-day streak! 🏆`;
    document.getElementById('streak-msg').textContent = msg;

    const chartEl = document.getElementById('progress-chart');
    const max = Math.max(...stats.week_study_data.map(d => d.minutes), 1);
    chartEl.innerHTML = `
      <div class="chart-bars" style="height:160px">
        ${stats.week_study_data.map(d => {
          const h = Math.max((d.minutes / max) * 140, 4);
          return `<div class="chart-bar-wrap">
            <span class="chart-bar-val">${d.minutes > 0 ? Math.round(d.minutes)+'m' : ''}</span>
            <div class="chart-bar" style="height:${h}px"></div>
          </div>`;
        }).join('')}
      </div>
      <div class="chart-labels">
        ${stats.week_study_data.map(d => `<span class="chart-label">${d.date}</span>`).join('')}
      </div>`;
  } catch (e) {
    console.error(e);
  }

  try {
    const subs = await api.getSubjects();
    const list = document.getElementById('subject-progress-list');
    if (subs.length === 0) {
      list.innerHTML = '<div class="empty-state-mini">No subjects added yet</div>';
      return;
    }
    list.innerHTML = subs.map(s => {
      const pct = s.task_count > 0 ? Math.round((s.completed_count / s.task_count) * 100) : 0;
      return `<div class="subject-prog-item">
        <div class="subject-prog-header">
          <span class="subject-prog-name"><span>${s.icon}</span>${s.name}</span>
          <span class="subject-prog-pct">${s.completed_count}/${s.task_count} tasks &bull; ${pct}%</span>
        </div>
        <div class="subject-prog-bar-wrap">
          <div class="subject-prog-bar" style="width:${pct}%;background:${s.color}"></div>
        </div>
      </div>`;
    }).join('');
  } catch (e) {}
}

// ── INIT ───────────────────────────────────────────────────────────────────
(async function init() {
  initSubjectModal();
  await populateSubjectDropdowns();
  navigate('dashboard');
})();
