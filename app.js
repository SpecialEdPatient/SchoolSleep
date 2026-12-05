const defaultAssignments = [
  { id: 1, name: "Math problem set", subject: "Math", time: "19:30", done: true },
  { id: 2, name: "History reading", subject: "History", time: "20:15", done: true },
  { id: 3, name: "Science worksheet", subject: "Science", time: "21:00", done: false },
  { id: 4, name: "English reflection", subject: "English", time: "21:30", done: false }
];
const defaultDevices = [
  { id: 1, name: "Phone", time: "21:45", active: true },
  { id: 2, name: "Laptop", time: "22:00", active: true },
  { id: 3, name: "Tablet", time: "21:30", active: false },
  { id: 4, name: "Game console", time: "21:00", active: false }
];

const todayKey = getDateKey(new Date());
function getStoredItem(key) {
  const currentValue = localStorage.getItem(`schoolsleep${key}`);
  return currentValue === null ? localStorage.getItem(`restday${key}`) : currentValue;
}

let assignments = JSON.parse(getStoredItem("Assignments") || "null") || defaultAssignments;
assignments = assignments.map((assignment) => ({
  ...assignment,
  dueDate: assignment.dueDate || todayKey
}));
let bedtime = getStoredItem("Bedtime") || "22:30";
let devices = JSON.parse(getStoredItem("Devices") || "null") || defaultDevices;
let progress = JSON.parse(getStoredItem("Progress") || "{}");

const assignmentList = document.getElementById("assignmentList");
const completedCount = document.getElementById("completedCount");
const remainingCount = document.getElementById("remainingCount");
const progressRing = document.getElementById("progressRing");
const assignmentStatus = document.getElementById("assignmentStatus");
const toast = document.getElementById("toast");

function getDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getTodayProgress() {
  if (!progress[todayKey]) progress[todayKey] = {};
  return progress[todayKey];
}

function save() {
  localStorage.setItem("schoolsleepAssignments", JSON.stringify(assignments));
  localStorage.setItem("schoolsleepBedtime", bedtime);
  localStorage.setItem("schoolsleepDevices", JSON.stringify(devices));
  localStorage.setItem("schoolsleepProgress", JSON.stringify(progress));
}

function formatTime(time) {
  const match = time.match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i);
  if (!match) return time;
  let hour = Number(match[1]);
  const minute = Number(match[2]);
  const period = match[3]?.toUpperCase();
  if (period === "PM" && hour < 12) hour += 12;
  if (period === "AM" && hour === 12) hour = 0;
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour >= 12 ? "PM" : "AM"}`;
}

function getAssignmentDueDate(assignment) {
  return assignment.dueDate || todayKey;
}

function getTimeMinutes(time) {
  const match = time.match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i);
  if (!match) return 0;
  let hour = Number(match[1]);
  const minute = Number(match[2]);
  const period = match[3]?.toUpperCase();
  if (period === "PM" && hour < 12) hour += 12;
  if (period === "AM" && hour === 12) hour = 0;
  return hour * 60 + minute;
}

function formatDueDate(dateKey) {
  const date = new Date(`${dateKey}T00:00:00`);
  if (dateKey === todayKey) return "Today";
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  if (dateKey === getDateKey(tomorrow)) return "Tomorrow";
  return date.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });
}

function renderAssignments() {
  assignmentList.innerHTML = "";
  const todayAssignments = assignments.filter((assignment) => getAssignmentDueDate(assignment) === todayKey);
  todayAssignments.forEach((assignment) => {
    const item = document.createElement("div");
    item.className = `assignment-item ${assignment.done ? "done" : ""}`;
    item.innerHTML = `
      <button class="assignment-check" aria-label="${assignment.done ? "Mark incomplete" : "Mark complete"}" data-id="${assignment.id}">
        <svg viewBox="0 0 24 24"><path d="m5 12 4 4L19 7"/></svg>
      </button>
      <div>
        <span class="assignment-name">${escapeHtml(assignment.name)}</span>
        <span class="assignment-meta">${escapeHtml(assignment.subject)} · Due ${escapeHtml(formatTime(assignment.time))}</span>
      </div>
      <span class="assignment-status ${assignment.done ? "complete" : ""}">${assignment.done ? "Done" : "Before 10 PM"}</span>
    `;
    assignmentList.appendChild(item);
  });

  const completed = todayAssignments.filter((item) => item.done).length;
  completedCount.textContent = completed;
  remainingCount.textContent = todayAssignments.length - completed;
  const percent = todayAssignments.length ? (completed / todayAssignments.length) * 100 : 0;
  progressRing.style.background = `radial-gradient(circle closest-side, #fff 78%, transparent 80%), conic-gradient(var(--purple) ${percent}%, #efeff7 0)`;
  assignmentStatus.textContent = todayAssignments.length && completed === todayAssignments.length
    ? "All due today are done"
    : completed ? "You're nearly done" : todayAssignments.length ? "Your plan starts now" : "Nothing due today";
  getTodayProgress().homework = todayAssignments.length > 0 && completed === todayAssignments.length;
  save();
  renderStats();
  renderAssignmentCalendar();
}

function renderAssignmentCalendar() {
  const list = document.getElementById("upcomingAssignmentList");
  const emptyState = document.getElementById("emptyAssignments");
  list.innerHTML = "";
  emptyState.classList.toggle("hidden", assignments.length > 0);

  const sortedAssignments = [...assignments].sort((a, b) => {
    const dateOrder = getAssignmentDueDate(a).localeCompare(getAssignmentDueDate(b));
    return dateOrder || getTimeMinutes(a.time) - getTimeMinutes(b.time);
  });
  const groups = new Map();
  sortedAssignments.forEach((assignment) => {
    const dueDate = getAssignmentDueDate(assignment);
    if (!groups.has(dueDate)) groups.set(dueDate, []);
    groups.get(dueDate).push(assignment);
  });

  groups.forEach((groupAssignments, dueDate) => {
    const group = document.createElement("section");
    group.className = "due-date-group";
    const heading = document.createElement("h4");
    heading.className = "due-date-heading";
    heading.textContent = dueDate < todayKey ? `Past due · ${formatDueDate(dueDate)}` : formatDueDate(dueDate);
    group.appendChild(heading);

    groupAssignments.forEach((assignment) => {
      const row = document.createElement("div");
      row.className = `calendar-assignment ${assignment.done ? "done" : ""}`;
      const dueStatus = assignment.done ? "Complete" : dueDate < todayKey ? "Overdue" : "Upcoming";
      const statusClass = assignment.done ? "complete" : dueDate < todayKey ? "overdue" : "";
      row.innerHTML = `
        <button class="calendar-task-check ${assignment.done ? "done" : ""}" type="button" aria-label="${assignment.done ? "Mark incomplete" : "Mark complete"}: ${escapeHtml(assignment.name)}" data-id="${assignment.id}">
          ${assignment.done ? "✓" : ""}
        </button>
        <div class="calendar-assignment-copy">
          <strong>${escapeHtml(assignment.name)}</strong>
          <small>${escapeHtml(assignment.subject)} · ${escapeHtml(formatTime(assignment.time))}</small>
        </div>
        <span class="calendar-assignment-status ${statusClass}">${dueStatus}</span>
      `;
      group.appendChild(row);
    });

    list.appendChild(group);
  });
}

document.getElementById("upcomingAssignmentList").addEventListener("click", (event) => {
  const button = event.target.closest(".calendar-task-check");
  if (!button) return;
  const assignment = assignments.find((item) => item.id === Number(button.dataset.id));
  if (!assignment) return;
  assignment.done = !assignment.done;
  renderAssignments();
  showToast(assignment.done ? "Assignment marked complete" : "Assignment reopened");
});

function escapeHtml(value) {
  const div = document.createElement("div");
  div.textContent = value;
  return div.innerHTML;
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  window.clearTimeout(showToast.timeout);
  showToast.timeout = window.setTimeout(() => toast.classList.remove("show"), 2400);
}

assignmentList.addEventListener("click", (event) => {
  const button = event.target.closest(".assignment-check");
  if (!button) return;
  const id = Number(button.dataset.id);
  const assignment = assignments.find((item) => item.id === id);
  if (!assignment) return;
  assignment.done = !assignment.done;
  renderAssignments();
  showToast(assignment.done ? "Task completed — nice work!" : "Task moved back to your list");
});

function openAssignmentModal() {
  document.getElementById("assignmentDate").value = todayKey;
  document.getElementById("assignmentModal").showModal();
}

document.getElementById("addAssignmentButton").addEventListener("click", openAssignmentModal);
document.getElementById("addCalendarAssignmentButton").addEventListener("click", openAssignmentModal);

document.getElementById("assignmentForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const name = document.getElementById("assignmentName");
  if (!name.value.trim()) return;
  assignments.push({
    id: Date.now(),
    name: name.value.trim(),
    subject: document.getElementById("assignmentSubject").value,
    dueDate: document.getElementById("assignmentDate").value,
    time: document.getElementById("assignmentTime").value,
    done: false
  });
  renderAssignments();
  name.value = "";
  document.getElementById("assignmentModal").close();
  showToast("Assignment added to your calendar");
});

document.getElementById("editBedtime").addEventListener("click", () => {
  document.getElementById("bedtimeInput").value = bedtime;
  document.getElementById("bedtimeModal").showModal();
});

document.getElementById("bedtimeForm").addEventListener("submit", (event) => {
  event.preventDefault();
  bedtime = document.getElementById("bedtimeInput").value;
  document.getElementById("bedtimeValue").textContent = formatTime(bedtime);
  save();
  updateBedtimeCountdown();
  renderStats();
  document.getElementById("bedtimeModal").close();
  showToast("Bedtime updated");
});

function showPage(view) {
  document.querySelectorAll(".nav-item").forEach((item) => {
    item.classList.toggle("active", item.dataset.view === view);
  });
  document.querySelectorAll(".page-view").forEach((page) => {
    const active = page.dataset.page === view;
    page.classList.toggle("hidden", !active);
    page.setAttribute("aria-hidden", String(!active));
  });
}

document.querySelectorAll(".nav-item").forEach((item) => {
  item.addEventListener("click", () => showPage(item.dataset.view));
});

function setAuthMode(mode) {
  const isSignup = mode === "signup";
  document.getElementById("signInTab").classList.toggle("active", !isSignup);
  document.getElementById("signInTab").setAttribute("aria-selected", String(!isSignup));
  document.getElementById("createAccountTab").classList.toggle("active", isSignup);
  document.getElementById("createAccountTab").setAttribute("aria-selected", String(isSignup));
  document.getElementById("nameField").classList.toggle("hidden", !isSignup);
  document.getElementById("accountName").required = isSignup;
  document.getElementById("accountPassword").minLength = isSignup ? 8 : 1;
  document.getElementById("accountPassword").autocomplete = isSignup ? "new-password" : "current-password";
  document.getElementById("authKicker").textContent = isSignup ? "YOUR SCHOOLSLEEP STARTS HERE" : "WELCOME BACK";
  document.getElementById("authTitle").textContent = isSignup ? "Create your account" : "Sign in to SchoolSleep";
  document.getElementById("authDescription").textContent = isSignup
    ? "Sign up to start building healthier evenings."
    : "Pick up where you left off with your evening plan.";
  document.getElementById("authSubmit").textContent = isSignup ? "Create account" : "Sign in";
}

document.getElementById("accountButton").addEventListener("click", () => {
  setAuthMode("signup");
  showPage("account");
});

document.getElementById("profileButton").addEventListener("click", () => {
  setAuthMode("signin");
  showPage("account");
});

document.getElementById("backToDashboard").addEventListener("click", () => showPage("today"));
document.getElementById("signInTab").addEventListener("click", () => setAuthMode("signin"));
document.getElementById("createAccountTab").addEventListener("click", () => setAuthMode("signup"));

document.getElementById("accountForm").addEventListener("submit", (event) => {
  event.preventDefault();
  event.currentTarget.reset();
  showToast("Prototype only — no account details were saved");
});

document.getElementById("focusSwitch").addEventListener("click", (event) => {
  const button = event.currentTarget;
  button.classList.toggle("active");
  const active = button.classList.contains("active");
  button.setAttribute("aria-checked", String(active));
  showToast(active ? "Focus rules are on" : "Focus rules are paused");
});

document.querySelectorAll(".check-button").forEach((button) => {
  button.addEventListener("click", () => {
    const done = !button.classList.contains("done");
    button.classList.toggle("done", done);
    const isLightsOut = button.closest(".routine-item").textContent.toLowerCase().includes("lights out");
    if (isLightsOut) {
      const now = new Date();
      const [hours, minutes] = bedtime.split(":").map(Number);
      const bedtimeToday = new Date(now);
      bedtimeToday.setHours(hours, minutes, 0, 0);
      getTodayProgress().bedtimeMarked = done;
      getTodayProgress().bedtime = done && now <= bedtimeToday;
      save();
      renderStats();
      showToast(done && now <= bedtimeToday ? "Lights out on time — well done!" : done ? "Lights out marked, but after your bedtime" : "Lights out goal reopened");
      return;
    }
    showToast(done ? "Routine step complete" : "Routine step reopened");
  });
});

document.getElementById("notificationButton").addEventListener("click", () => {
  showToast("No new notifications");
});

document.querySelectorAll(".modal-close").forEach((button) => {
  button.addEventListener("click", () => button.closest("dialog").close());
});

function renderStats() {
  const records = progress;
  const todayProgress = getTodayProgress();
  let date = new Date();
  let streak = 0;
  if (!(todayProgress.homework && todayProgress.bedtime)) date.setDate(date.getDate() - 1);
  while (true) {
    const record = records[getDateKey(date)];
    if (!record || !record.homework || !record.bedtime) break;
    streak += 1;
    date.setDate(date.getDate() - 1);
  }

  document.getElementById("streakDays").textContent = streak;
  document.getElementById("streakUnit").textContent = streak === 1 ? "day" : "days";
  document.getElementById("statsStreak").textContent = streak;
  document.getElementById("statsDayLabel").textContent = streak === 1 ? "day" : "days";
  document.getElementById("streakCaption").textContent = streak
    ? "Both goals complete, day after day. Keep it up!"
    : "Your streak starts when you complete both goals today.";
  document.getElementById("homeworkGoalStatus").textContent = todayProgress.homework ? "All assignments completed" : "Complete every task due today";
  document.getElementById("homeworkGoalState").textContent = todayProgress.homework ? "Complete" : "In progress";
  document.getElementById("homeworkGoalState").classList.toggle("complete", Boolean(todayProgress.homework));
  document.getElementById("bedtimeGoalStatus").textContent = todayProgress.bedtime
    ? "You made your bedtime"
    : todayProgress.bedtimeMarked ? "Lights out was after your bedtime" : "Mark lights out in your routine";
  document.getElementById("bedtimeGoalState").textContent = todayProgress.bedtime ? "Complete" : todayProgress.bedtimeMarked ? "Too late" : "Waiting";
  document.getElementById("bedtimeGoalState").classList.toggle("complete", Boolean(todayProgress.bedtime));
  document.getElementById("statsBedtime").textContent = formatTime(bedtime);
  const lightsOutButton = Array.from(document.querySelectorAll(".routine-item")).find((item) => item.textContent.toLowerCase().includes("lights out"));
  if (lightsOutButton) lightsOutButton.querySelector(".check-button").classList.toggle("done", Boolean(todayProgress.bedtimeMarked));
}

function renderDevices() {
  const list = document.getElementById("deviceList");
  list.innerHTML = "";
  devices.forEach((device) => {
    const row = document.createElement("div");
    row.className = "device-row";
    row.innerHTML = `
      <div class="device-icon" aria-hidden="true">${getDeviceIcon(device.name)}</div>
      <div class="device-copy"><strong>${escapeHtml(device.name)}</strong><small>${device.active ? "Scheduled to shut off" : "Timer paused"}</small></div>
      <label class="device-time-label" aria-label="Shut-off time for ${escapeHtml(device.name)}">
        <input class="device-time" type="time" value="${escapeHtml(device.time)}" data-id="${device.id}" ${device.active ? "" : "disabled"} />
      </label>
      <button class="switch device-toggle ${device.active ? "active" : ""}" type="button" role="switch" aria-checked="${device.active}" aria-label="${device.active ? "Pause" : "Enable"} ${escapeHtml(device.name)} timer" data-id="${device.id}"><span></span></button>
    `;
    list.appendChild(row);
  });
}

function getDeviceIcon(name) {
  const device = name.toLowerCase();
  if (device.includes("phone")) return "▯";
  if (device.includes("laptop") || device.includes("computer")) return "▱";
  if (device.includes("tablet")) return "▯";
  if (device.includes("console") || device.includes("game")) return "◈";
  return "◉";
}

document.getElementById("deviceList").addEventListener("change", (event) => {
  if (!event.target.matches(".device-time")) return;
  const device = devices.find((item) => item.id === Number(event.target.dataset.id));
  if (!device) return;
  device.time = event.target.value;
  save();
  renderDevices();
  showToast(`${device.name} timer updated`);
});

document.getElementById("deviceList").addEventListener("click", (event) => {
  const button = event.target.closest(".device-toggle");
  if (!button) return;
  const device = devices.find((item) => item.id === Number(button.dataset.id));
  if (!device) return;
  device.active = !device.active;
  save();
  renderDevices();
  showToast(`${device.name} timer ${device.active ? "enabled" : "paused"}`);
});

document.getElementById("addDeviceButton").addEventListener("click", () => {
  document.getElementById("deviceModal").showModal();
});

document.getElementById("deviceForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const nameInput = document.getElementById("deviceName");
  const name = nameInput.value.trim();
  if (!name) return;
  devices.push({
    id: Date.now(),
    name,
    time: document.getElementById("deviceTime").value,
    active: true
  });
  save();
  renderDevices();
  nameInput.value = "";
  document.getElementById("deviceModal").close();
  showToast(`${name} added to your device schedule`);
});

function updateBedtimeCountdown() {
  const [hours, minutes] = bedtime.split(":").map(Number);
  const now = new Date();
  let bedtimeDate = new Date(now);
  bedtimeDate.setHours(hours, minutes, 0, 0);
  if (bedtimeDate <= now) bedtimeDate.setDate(bedtimeDate.getDate() + 1);
  const diff = bedtimeDate - now;
  const hoursLeft = Math.floor(diff / 3600000);
  const minutesLeft = Math.max(0, Math.ceil((diff % 3600000) / 60000));
  document.getElementById("heroCountdown").textContent = `${hoursLeft}h ${minutesLeft}m`;
  document.getElementById("bedtimeValue").textContent = formatTime(bedtime);
}

document.getElementById("bedtimeValue").textContent = formatTime(bedtime);
renderAssignments();
renderDevices();
renderStats();
updateBedtimeCountdown();
