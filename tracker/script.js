// --- State & Constants ---
const calendarEl = document.getElementById('calendar');
const statsEl = document.getElementById('stats');
const streaksEl = document.getElementById('streaks');
const modal = document.getElementById('eggs-modal');
const closeModalBtn = document.getElementById('close-modal');
const eggsInput = document.getElementById('eggs-input');
const saveEggsBtn = document.getElementById('save-eggs');
const modalDate = document.getElementById('modal-date');
const workoutTypeInput = document.getElementById('workout-type');
const notesInput = document.getElementById('notes-input');
const monthLabel = document.getElementById('month-label');
const prevMonthBtn = document.getElementById('prev-month');
const nextMonthBtn = document.getElementById('next-month');
const startTimeInput = document.getElementById('start-time-input');
const endTimeInput = document.getElementById('end-time-input');
const deleteDayBtn = document.getElementById('delete-day');

const STORAGE_KEY = 'gym_eggs_tracker_v2';
let data = {};
let selectedDate = null;
let viewYear, viewMonth;

// --- Helpers ---
function getToday() {
  const now = new Date();
  return now.toISOString().slice(0, 10);
}
function getMonthDays(year, month) {
  return new Date(year, month + 1, 0).getDate();
}
function getFirstDayOfWeek(year, month) {
  return new Date(year, month, 1).getDay();
}
function formatDate(year, month, day) {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}
function loadData() {
  const raw = localStorage.getItem(STORAGE_KEY);
  data = raw ? JSON.parse(raw) : {};
}
function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}
function getMonthName(month) {
  return new Date(2000, month, 1).toLocaleString('default', { month: 'long' });
}
function getAllDatesInMonth(year, month) {
  const days = getMonthDays(year, month);
  let arr = [];
  for (let d = 1; d <= days; d++) {
    arr.push(formatDate(year, month, d));
  }
  return arr;
}

// --- Calendar Render ---
function renderCalendar() {
  calendarEl.innerHTML = '';
  // Weekday headers
  const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  weekdays.forEach(wd => {
    const wdEl = document.createElement('div');
    wdEl.textContent = wd;
    wdEl.className = 'weekday';
    calendarEl.appendChild(wdEl);
  });
  // Empty slots before first day
  const firstDay = getFirstDayOfWeek(viewYear, viewMonth);
  for (let i = 0; i < firstDay; i++) {
    const empty = document.createElement('div');
    calendarEl.appendChild(empty);
  }
  // Days
  const daysInMonth = getMonthDays(viewYear, viewMonth);
  for (let day = 1; day <= daysInMonth; day++) {
    const dateStr = formatDate(viewYear, viewMonth, day);
    const entry = data[dateStr] || {};
    const dayEl = document.createElement('div');
    dayEl.className = 'day';
    if (dateStr === getToday()) dayEl.classList.add('today');
    if (entry.gym) dayEl.classList.add('gym');
    dayEl.textContent = day;
    // Workout badges (multiple)
    if (entry.gym && Array.isArray(entry.workoutTypes)) {
      entry.workoutTypes.forEach(type => {
        const badge = document.createElement('span');
        badge.className = 'workout-badge';
        badge.textContent = type;
        dayEl.appendChild(badge);
      });
    }
    // Eggs badge
    if (entry.gym && entry.eggs > 0) {
      const badge = document.createElement('span');
      badge.className = 'eggs-badge';
      badge.textContent = entry.eggs + '🥚';
      dayEl.appendChild(badge);
    }
    // Time info as tooltip
    if (entry.gym && entry.startTime && entry.endTime) {
      dayEl.title = `Time: ${entry.startTime} - ${entry.endTime}`;
    } else if (entry.gym && (entry.startTime || entry.endTime)) {
      dayEl.title = `Time: ${entry.startTime || '?'} - ${entry.endTime || '?'}`;
    }
    dayEl.addEventListener('click', () => onDayClick(dateStr));
    calendarEl.appendChild(dayEl);
  }
}

// --- Stats Render ---
function renderStats() {
  let gymDays = 0, totalEggs = 0;
  let workouts = {};
  getAllDatesInMonth(viewYear, viewMonth).forEach(dateStr => {
    const entry = data[dateStr];
    if (entry && entry.gym) {
      gymDays++;
      if (entry.eggs) totalEggs += entry.eggs;
      if (Array.isArray(entry.workoutTypes)) {
        entry.workoutTypes.forEach(type => {
          workouts[type] = (workouts[type] || 0) + 1;
        });
      }
    }
  });
  const avgEggs = gymDays ? (totalEggs / gymDays).toFixed(1) : 0;
  let workoutStats = Object.entries(workouts).map(([type, count]) => `${type}: ${count}`).join(' | ');
  if (!workoutStats) workoutStats = 'No workouts logged';
  statsEl.innerHTML = `
    <div class="stat">
      <div>🏋️‍♂️</div>
      <div><b>${gymDays}</b> Gym Days</div>
    </div>
    <div class="stat">
      <div>🥚</div>
      <div><b>${totalEggs}</b> Eggs</div>
    </div>
    <div class="stat">
      <div>📊</div>
      <div><b>${avgEggs}</b> Avg/Day</div>
    </div>
    <div class="stat">
      <div>💪</div>
      <div>${workoutStats}</div>
    </div>
  `;
}

// --- Streaks & Achievements ---
function renderStreaks() {
  let bestStreak = 0, currentStreak = 0, maxStreak = 0;
  let lastGym = false;
  getAllDatesInMonth(viewYear, viewMonth).forEach(dateStr => {
    const entry = data[dateStr];
    if (entry && entry.gym) {
      currentStreak++;
      if (currentStreak > maxStreak) maxStreak = currentStreak;
      lastGym = true;
    } else {
      currentStreak = 0;
      lastGym = false;
    }
  });
  bestStreak = maxStreak;
  let achievement = '';
  if (bestStreak >= 7) achievement = '🔥 7+ day streak!';
  else if (bestStreak >= 3) achievement = '👏 3+ day streak!';
  streaksEl.textContent = `Best streak: ${bestStreak} days. ${achievement}`;
}

// --- Month Navigation ---
function updateMonthLabel() {
  monthLabel.textContent = `${getMonthName(viewMonth)} ${viewYear}`;
}
function changeMonth(delta) {
  viewMonth += delta;
  if (viewMonth < 0) {
    viewMonth = 11;
    viewYear--;
  } else if (viewMonth > 11) {
    viewMonth = 0;
    viewYear++;
  }
  renderAll();
}
if (prevMonthBtn && nextMonthBtn) {
  prevMonthBtn.onclick = () => changeMonth(-1);
  nextMonthBtn.onclick = () => changeMonth(1);
}

// --- Day Click Handler ---
function onDayClick(dateStr) {
  const entry = data[dateStr] || { gym: false, eggs: 0, workoutTypes: [], notes: '', startTime: '', endTime: '' };
  selectedDate = dateStr;
  eggsInput.value = entry.eggs || '';
  notesInput.value = entry.notes || '';
  startTimeInput.value = entry.startTime || '';
  endTimeInput.value = entry.endTime || '';
  // Set checkboxes
  const checkboxes = document.querySelectorAll('.workout-type-checkbox');
  checkboxes.forEach(cb => {
    cb.checked = (entry.workoutTypes || []).includes(cb.value);
  });
  modalDate.textContent = `For ${dateStr}`;
  modal.classList.remove('hidden');
  setTimeout(() => eggsInput.focus(), 100);
}

// --- Modal Logic ---
closeModalBtn.onclick = () => {
  modal.classList.add('hidden');
  selectedDate = null;
};
saveEggsBtn.onclick = () => {
  const eggs = parseInt(eggsInput.value) || 0;
  const notes = notesInput.value.trim();
  const startTime = startTimeInput.value;
  const endTime = endTimeInput.value;
  const checkboxes = document.querySelectorAll('.workout-type-checkbox');
  const workoutTypes = Array.from(checkboxes).filter(cb => cb.checked).map(cb => cb.value);
  if (workoutTypes.length < 2) {
    alert('Please select at least 2 workout types!');
    return;
  }
  if (selectedDate) {
    data[selectedDate] = {
      gym: true,
      eggs,
      workoutTypes,
      notes,
      startTime,
      endTime
    };
    saveData();
    renderAll();
    modal.classList.add('hidden');
    selectedDate = null;
  }
};

deleteDayBtn.onclick = () => {
  if (selectedDate && data[selectedDate]) {
    if (confirm('Delete all data for this day?')) {
      delete data[selectedDate];
      saveData();
      renderAll();
      modal.classList.add('hidden');
      selectedDate = null;
    }
  }
};

window.onclick = function(event) {
  if (event.target === modal) {
    modal.classList.add('hidden');
    selectedDate = null;
  }
};

document.addEventListener('DOMContentLoaded', () => {
  loadData();
  const now = new Date();
  viewYear = now.getFullYear();
  viewMonth = now.getMonth();
  renderAll();
});

function renderAll() {
  updateMonthLabel();
  renderCalendar();
  renderStats();
  renderStreaks();
}