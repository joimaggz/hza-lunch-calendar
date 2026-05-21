const STORAGE_KEYS = {
  currentUser: "hza-lunch-current-user"
};

const API_STATE_URL = "/api/state";
const API_BACKUP_URL = "/api/backup";
const TOTAL_WORK_WEEKS = 14;
const MAX_CHANGE_LOG_ENTRIES = 20;
const MAX_CHANGE_LOG_TEXT_LENGTH = 240;
const AUTO_SCHEDULING_EXCLUDED_EMPLOYEE_IDS = new Set([
  "dan-zohar",
  "marit-justine-haugen",
  "froya"
]);

const EMPLOYEES = [
  {
    id: "dan-zohar",
    name: "Dan Zohar",
    shortName: "Dan",
    image: "https://static.wixstatic.com/media/08aa82_68c66193a3c740debebd2637be4d58ec~mv2.jpg/v1/crop/x_438,y_0,w_605,h_800/fill/w_224,h_299,al_c,q_90,usm_0.66_1.00_0.01,enc_avif,quality_auto/08aa82_68c66193a3c740debebd2637be4d58ec~mv2.jpg"
  },
  {
    id: "gudrun-jona-arinbjarnardottir",
    name: "Gudrun Jona Arinbjarnardottir",
    shortName: "Gudrun",
    image: "https://static.wixstatic.com/media/08aa82_0634044283624067b422c86b02ace8a8~mv2.jpg/v1/crop/x_2,y_0,w_2946,h_3932/fill/w_224,h_299,al_c,q_90,usm_0.66_1.00_0.01,enc_avif,quality_auto/Gudrun%202024.jpg"
  },
  {
    id: "sophie-dorn",
    name: "Sophie Dorn",
    shortName: "Sophie",
    image: "https://static.wixstatic.com/media/08aa82_1680af3630244e76988954fc843cf473~mv2.jpg/v1/crop/x_2,y_0,w_2946,h_3932/fill/w_224,h_299,al_c,q_90,usm_0.66_1.00_0.01,enc_avif,quality_auto/Sophie%202024.jpg"
  },
  {
    id: "marit-justine-haugen",
    name: "Marit Justine Haugen",
    shortName: "Marit",
    image: "https://static.wixstatic.com/media/08aa82_e5065e2e615d4e31bcc260011710e6df~mv2.jpg/v1/crop/x_294,y_22,w_568,h_756/fill/w_224,h_299,al_c,q_90,usm_0.66_1.00_0.01,enc_avif,quality_auto/08aa82_e5065e2e615d4e31bcc260011710e6df~mv2.jpg"
  },
  {
    id: "johann-magnus-kjartansson",
    name: "Johann Magnus Kjartansson",
    shortName: "Johann",
    image: "https://static.wixstatic.com/media/08aa82_3c008775ca6c4a8abe99f6773b79f6a9~mv2.jpg/v1/crop/x_384,y_0,w_665,h_800/fill/w_224,h_299,al_c,q_90,usm_0.66_1.00_0.01,enc_avif,quality_auto/08aa82_3c008775ca6c4a8abe99f6773b79f6a9~mv2.jpg"
  },
  {
    id: "veronika-scerbanovska",
    name: "Veronika Scerbanovska",
    shortName: "Veronika",
    image: "https://static.wixstatic.com/media/08aa82_3c68968fc9db47cea4655f1c2fb1d2cf~mv2.jpg/v1/crop/x_1,y_0,w_2222,h_2967/fill/w_224,h_299,al_c,q_90,usm_0.66_1.00_0.01,enc_avif,quality_auto/Veronika.jpg"
  },
  {
    id: "aleksandra-volfova",
    name: "Aleksandra Volfova",
    shortName: "Aleksandra",
    image: "https://static.wixstatic.com/media/08aa82_c8c1e195a130479698337c50d367bfc8~mv2.jpg/v1/crop/x_2,y_0,w_2946,h_3932/fill/w_224,h_299,al_c,q_90,usm_0.66_1.00_0.01,enc_avif,quality_auto/aleksandra%202024.jpg"
  },
  {
    id: "marco-boella",
    name: "Marco Boella",
    shortName: "Marco",
    image: "https://static.wixstatic.com/media/08aa82_a4ca27647817487d94c5e68ecd9631ec~mv2.jpg/v1/crop/x_281,y_0,w_602,h_800/fill/w_224,h_299,al_c,q_90,usm_0.66_1.00_0.01,enc_avif,quality_auto/08aa82_a4ca27647817487d94c5e68ecd9631ec~mv2.jpg"
  },
  {
    id: "froya",
    name: "Frøya",
    shortName: "Frøya",
    image: "https://static.wixstatic.com/media/08aa82_04ba5327208a49eaa178e32ee8bee4da~mv2.jpg/v1/crop/x_2,y_0,w_2946,h_3932/fill/w_224,h_299,al_c,q_90,usm_0.66_1.00_0.01,enc_avif,quality_auto/fr%C3%B8ya%201.jpg"
  }
];

const ALPHABETICAL_EMPLOYEES = [...EMPLOYEES].sort((left, right) =>
  left.shortName.localeCompare(right.shortName, "nb")
);

const state = {
  currentUserId: loadLocalValue(STORAGE_KEYS.currentUser, ""),
  assignments: {},
  changeLog: [],
  weekAvailability: {},
  weekAssignmentBackups: {},
  dateRange: buildDateRange(),
  pendingSwapDate: null,
  rolloverChanged: false,
  serverError: "",
  isLoading: true
};

const elements = {
  weekCalendar: document.getElementById("weekCalendar"),
  weekAvailabilityList: document.getElementById("weekAvailabilityList"),
  rangeCalendar: document.getElementById("rangeCalendar"),
  todayCardContent: document.getElementById("todayCardContent"),
  changeLog: document.getElementById("changeLog"),
  currentUserLabel: document.getElementById("currentUserLabel"),
  changeUserBtn: document.getElementById("changeUserBtn"),
  backupNowBtn: document.getElementById("backupNowBtn"),
  userDialog: document.getElementById("userDialog"),
  userForm: document.getElementById("userForm"),
  userSelect: document.getElementById("userSelect"),
  swapDialog: document.getElementById("swapDialog"),
  swapForm: document.getElementById("swapForm"),
  swapDialogText: document.getElementById("swapDialogText"),
  swapPersonSelect: document.getElementById("swapPersonSelect"),
  swapDateSelect: document.getElementById("swapDateSelect"),
  clearLogBtn: document.getElementById("clearLogBtn"),
  resetWeekBtn: document.getElementById("resetWeekBtn"),
  cancelSwapBtn: document.getElementById("cancelSwapBtn"),
  serverNotice: document.getElementById("serverNotice")
};

init();

async function init() {
  populateUserSelects();
  bindEvents();
  await loadSharedState();
  if (state.rolloverChanged && !state.serverError) {
    await saveSharedState();
    state.rolloverChanged = false;
  }
  ensureCurrentUser();

  if (Object.keys(state.assignments).length === 0 && !state.serverError) {
    await generatePlan(false);
  } else {
    render();
  }
}

function bindEvents() {
  elements.clearLogBtn.addEventListener("click", async () => {
    await clearLog();
  });
  elements.changeUserBtn.addEventListener("click", openUserDialog);
  elements.backupNowBtn.addEventListener("click", async () => {
    await createManualBackup();
  });
  elements.resetWeekBtn.addEventListener("click", renderWeekCalendar);
  elements.cancelSwapBtn.addEventListener("click", () => elements.swapDialog.close());

  elements.userForm.addEventListener("submit", (event) => {
    event.preventDefault();
    state.currentUserId = elements.userSelect.value;
    persistCurrentUser();
    elements.userDialog.close();
    render();
  });

  elements.swapForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const sourceDate = state.pendingSwapDate;
    const targetDate = elements.swapDateSelect.value;
    if (!sourceDate || !targetDate) {
      return;
    }

    const sourcePersonId = state.assignments[sourceDate];
    const targetPersonId = state.assignments[targetDate];
    if (!sourcePersonId || !targetPersonId) {
      return;
    }

    state.assignments[sourceDate] = targetPersonId;
    state.assignments[targetDate] = sourcePersonId;
    addLog(
      "Swap completed",
      `${getEmployee(sourcePersonId).shortName} and ${getEmployee(targetPersonId).shortName} swapped ${formatLongDate(sourceDate)} with ${formatLongDate(targetDate)}.`
    );

    if (await saveSharedState()) {
      syncWeekAssignmentBackups([sourceDate, targetDate]);
      state.pendingSwapDate = null;
      elements.swapDialog.close();
      render();
    }
  });
}

function populateUserSelects() {
  const options = EMPLOYEES.map((employee) => `<option value="${employee.id}">${employee.shortName}</option>`).join("");
  elements.userSelect.innerHTML = options;
  elements.swapPersonSelect.innerHTML = options;
}

async function loadSharedState() {
  state.isLoading = true;
  render();

  try {
    const response = await fetch(API_STATE_URL, { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`Server returned ${response.status}`);
    }

    const payload = await response.json();
    state.assignments = sanitizeAssignments(payload.assignments);
    state.changeLog = sanitizeChangeLog(payload.changeLog);
    state.weekAvailability = sanitizeWeekAvailability(payload.weekAvailability);
    state.weekAssignmentBackups = sanitizeWeekAssignmentBackups(payload.weekAssignmentBackups);
    if (hasStaleDates(state.assignments)) {
      await createBackupOnServer(getRolloverBackupLabel(), false);
    }
    rollForwardState();
    state.serverError = "";
  } catch (error) {
    state.serverError = `Could not reach the shared server data. Start the local host on the server PC and reload this page.`;
    state.assignments = {};
    state.changeLog = [];
    state.weekAvailability = {};
    state.weekAssignmentBackups = {};
  } finally {
    state.isLoading = false;
  }
}

async function saveSharedState() {
  if (state.serverError) {
    render();
  }

  try {
    state.changeLog = sanitizeChangeLog(state.changeLog);
    const response = await fetch(API_STATE_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        assignments: state.assignments,
        changeLog: state.changeLog,
        weekAvailability: state.weekAvailability,
        weekAssignmentBackups: state.weekAssignmentBackups
      })
    });

    if (!response.ok) {
      throw new Error(`Server returned ${response.status}`);
    }

    state.serverError = "";
    return true;
  } catch (error) {
    state.serverError = "Saving failed because the shared server is unavailable.";
    render();
    return false;
  }
}

function ensureCurrentUser() {
  if (!state.currentUserId || !getEmployee(state.currentUserId)) {
    state.currentUserId = EMPLOYEES[0].id;
    persistCurrentUser();
    render();
    openUserDialog();
    return;
  }

  render();
}

function persistCurrentUser() {
  localStorage.setItem(STORAGE_KEYS.currentUser, JSON.stringify(state.currentUserId));
}

function openUserDialog() {
  elements.userSelect.value = state.currentUserId || EMPLOYEES[0].id;
  elements.userDialog.showModal();
}

function buildDateRange() {
  const start = getMonday(new Date());
  const dates = [];

  for (let weekIndex = 0; weekIndex < TOTAL_WORK_WEEKS; weekIndex += 1) {
    for (let dayIndex = 0; dayIndex < 5; dayIndex += 1) {
      const cursor = new Date(start);
      cursor.setDate(cursor.getDate() + weekIndex * 7 + dayIndex);
      dates.push(toKey(cursor));
    }
  }

  return dates;
}

async function generatePlan(addToLog) {
  if (state.serverError && !state.isLoading) {
    render();
  }

  const lockedDates = new Set(hasAssignments() ? getCurrentWeekDateKeys() : []);
  const nextAssignments = {};
  const futureWeekKeys = new Set();
  const usage = Object.fromEntries(EMPLOYEES.map((employee) => [employee.id, 0]));
  let previousEmployeeId = null;

  state.dateRange.forEach((dateKey) => {
    if (!lockedDates.has(dateKey)) {
      return;
    }

    const lockedEmployeeId = state.assignments[dateKey];
    if (!lockedEmployeeId || !getEmployee(lockedEmployeeId)) {
      return;
    }

    nextAssignments[dateKey] = lockedEmployeeId;
    usage[lockedEmployeeId] += 1;
    previousEmployeeId = lockedEmployeeId;
  });

  state.dateRange.forEach((dateKey, index) => {
    if (lockedDates.has(dateKey)) {
      return;
    }

    futureWeekKeys.add(getWeekKey(dateKey));
    const selected = selectBestEmployeeForDate(dateKey, nextAssignments, getAvailableEmployeeIds(dateKey), usage, previousEmployeeId, index);

    nextAssignments[dateKey] = selected.id;
    usage[selected.id] += 1;
    previousEmployeeId = selected.id;
  });

  state.assignments = nextAssignments;

  futureWeekKeys.forEach((weekKey) => {
    rebalanceWeekAssignments(weekKey, { preferBackup: false });
  });

  syncWeekAssignmentBackups(state.dateRange);

  if (addToLog) {
    addLog(
      "Plan generated",
      lockedDates.size > 0
        ? "The long-term plan was reshuffled while keeping the current week unchanged."
        : "A fresh three-month lunch rotation was created."
    );
  }

  if (await saveSharedState()) {
    render();
  }
}

async function clearPlan() {
  state.assignments = {};
  state.weekAssignmentBackups = {};
  addLog("Plan cleared", "All lunch assignments were removed.");

  if (await saveSharedState()) {
    render();
  }
}

async function clearLog() {
  state.changeLog = [];

  if (await saveSharedState()) {
    renderChangeLog();
  }
}

function hasAssignments() {
  return Object.keys(state.assignments).length > 0;
}

function rollForwardState() {
  const allowedDates = new Set(state.dateRange);
  const previousAssignmentsJson = JSON.stringify(state.assignments);
  const previousAvailabilityJson = JSON.stringify(state.weekAvailability);
  const previousBackupsJson = JSON.stringify(state.weekAssignmentBackups);
  const retainedAssignments = Object.fromEntries(
    Object.entries(state.assignments).filter(([dateKey, employeeId]) => allowedDates.has(dateKey) && typeof employeeId === "string" && !!getEmployee(employeeId))
  );

  state.assignments = retainedAssignments;
  pruneWeekState();
  fillMissingAssignments();
  syncWeekAssignmentBackups(state.dateRange);
  state.rolloverChanged =
    previousAssignmentsJson !== JSON.stringify(state.assignments) ||
    previousAvailabilityJson !== JSON.stringify(state.weekAvailability) ||
    previousBackupsJson !== JSON.stringify(state.weekAssignmentBackups);
}

function pruneWeekState() {
  const validWeekKeys = new Set(state.dateRange.map((dateKey) => getWeekKey(dateKey)));

  state.weekAvailability = Object.fromEntries(
    Object.entries(state.weekAvailability).filter(([weekKey]) => validWeekKeys.has(weekKey))
  );

  state.weekAssignmentBackups = Object.fromEntries(
    Object.entries(state.weekAssignmentBackups).filter(([weekKey]) => validWeekKeys.has(weekKey))
  );
}

function fillMissingAssignments() {
  const usage = countAssignments(state.assignments);

  state.dateRange.forEach((dateKey, index) => {
    const existingEmployeeId = state.assignments[dateKey];
    if (existingEmployeeId && getEmployee(existingEmployeeId)) {
      return;
    }

    const previousDate = index > 0 ? state.dateRange[index - 1] : null;
    const previousEmployeeId = previousDate ? state.assignments[previousDate] : null;
    const selected = selectBestEmployeeForDate(
      dateKey,
      state.assignments,
      getAvailableEmployeeIds(dateKey),
      usage,
      previousEmployeeId,
      index
    );

    state.assignments[dateKey] = selected.id;
    usage[selected.id] = (usage[selected.id] || 0) + 1;
  });
}

function getCurrentWeekDateKeys() {
  const monday = getMonday(new Date());
  return Array.from({ length: 5 }, (_, index) => {
    const date = new Date(monday);
    date.setDate(date.getDate() + index);
    return toKey(date);
  });
}

function render() {
  renderServerNotice();
  renderWeekCalendar();
  renderRangeCalendar();
  renderTodayCard();
  renderChangeLog();
  renderCurrentUser();
}

function renderServerNotice() {
  if (!elements.serverNotice) {
    return;
  }

  if (state.serverError) {
    elements.serverNotice.hidden = false;
    elements.serverNotice.textContent = state.serverError;
    return;
  }

  if (state.isLoading) {
    elements.serverNotice.hidden = false;
    elements.serverNotice.textContent = "Loading shared lunch plan from the local server...";
    return;
  }

  elements.serverNotice.hidden = true;
  elements.serverNotice.textContent = "";
}

function renderWeekCalendar() {
  const weekDates = getCurrentWeekDateKeys();
  const currentWeekKey = getWeekKey(weekDates[0]);

  elements.weekCalendar.innerHTML = weekDates.map((dateKey) => renderDayCard(dateKey)).join("");
  elements.weekAvailabilityList.innerHTML = renderWeekAvailability(currentWeekKey);
  bindAssignmentControls(elements.weekCalendar);
  bindAvailabilityControls(elements.weekAvailabilityList);
}

function renderRangeCalendar() {
  const weeks = [];
  for (let index = 0; index < state.dateRange.length; index += 5) {
    weeks.push(state.dateRange.slice(index, index + 5));
  }

  const currentWeekDates = new Set(getCurrentWeekDateKeys());
  const futureWeeks = weeks.filter((weekDates) => !weekDates.every((dateKey) => currentWeekDates.has(dateKey)));

  elements.rangeCalendar.innerHTML = futureWeeks
    .map((weekDates) => {
      const start = weekDates[0];
      const end = weekDates[weekDates.length - 1];
      const weekKey = getWeekKey(start);
      return `
        <section class="week-group">
          <div class="week-group-head">
            <div class="week-group-title">
              <strong>Week ${getWeekNumber(start)}</strong>
              <span>${formatShortDate(start)} - ${formatShortDate(end)}</span>
            </div>
            <button class="week-randomize-button" type="button" data-action="randomize-week" data-week-key="${weekKey}">Randomize</button>
          </div>
          <div class="week-group-body">
            <aside class="week-availability" data-week-key="${weekKey}">
              <p class="week-availability-title">Available</p>
              <div class="week-availability-list">
                ${renderWeekAvailability(weekKey)}
              </div>
            </aside>
            <div class="week-grid">
              ${weekDates.map((dateKey) => renderRangeDay(dateKey)).join("")}
            </div>
          </div>
        </section>
      `;
    })
    .join("");

  bindAssignmentControls(elements.rangeCalendar);
  bindAvailabilityControls(elements.rangeCalendar);
}

function renderTodayCard() {
  const todayInfo = getTodayAssignment();

  if (state.isLoading) {
    elements.todayCardContent.innerHTML = `<p class="empty-note">Loading shared plan...</p>`;
    return;
  }

  if (!todayInfo) {
    elements.todayCardContent.innerHTML = `<p class="empty-note">No weekday lunch duty falls in the current schedule.</p>`;
    return;
  }

  const employee = getEmployee(todayInfo.employeeId);
  const isToday = todayInfo.dateKey === toKey(new Date());
  const label = isToday ? "Making lunch today" : `Next lunch duty is ${formatLongDate(todayInfo.dateKey)}`;

  elements.todayCardContent.innerHTML = `
    <div class="today-person">
      <img class="avatar avatar--large" src="${employee.image}" alt="${employee.name}">
      <div class="today-meta">
        <h3>${employee.shortName}</h3>
        <p>${label}</p>
      </div>
    </div>
  `;
}

function renderChangeLog() {
  if (state.serverError) {
    elements.changeLog.innerHTML = `<p class="empty-note">${state.serverError}</p>`;
    return;
  }

  if (state.changeLog.length === 0) {
    elements.changeLog.innerHTML = `<p class="empty-note">No changes yet.</p>`;
    return;
  }

  elements.changeLog.innerHTML = state.changeLog
    .slice()
    .reverse()
    .map((entry) => `
      <article class="log-entry">
        <strong>${entry.title}</strong>
        <p>${entry.detail}</p>
        <time>${entry.time}</time>
      </article>
    `)
    .join("");
}

function renderCurrentUser() {
  const employee = getEmployee(state.currentUserId);
  const isJohann = !!employee && employee.id === "johann-magnus-kjartansson";
  elements.currentUserLabel.textContent = employee ? `You are ${employee.shortName}` : "No user selected";
  elements.changeUserBtn.textContent = employee ? `You are ${employee.shortName} - Change user` : "Change user";
  elements.backupNowBtn.hidden = !isJohann;
}

function renderDayCard(dateKey) {
  const employeeId = state.assignments[dateKey];
  const employee = employeeId ? getEmployee(employeeId) : null;

  return `
    <article class="day-card ${employee ? "" : "day-card--muted"}" data-date="${dateKey}">
      <div class="day-date">
        <span class="day-name">${formatWeekday(new Date(dateKey))}</span>
        <span class="day-number">${formatLongDate(dateKey)}</span>
      </div>
      <div class="assigned-person">
        ${employee ? `<img class="avatar" src="${employee.image}" alt="${employee.name}">` : ""}
        <div>
          <div class="person-name">${employee ? employee.shortName : "Unassigned"}</div>
        </div>
      </div>
      <div class="card-actions">
        ${renderControls(dateKey)}
      </div>
    </article>
  `;
}

function renderRangeDay(dateKey) {
  const employeeId = state.assignments[dateKey];
  const employee = employeeId ? getEmployee(employeeId) : null;

  return `
    <article class="range-day" data-date="${dateKey}">
      <div class="range-day-top">
        <div class="range-day-heading">
          <span class="day-name">${formatWeekday(new Date(dateKey))}</span>
          <span class="day-number">${formatLongDate(dateKey)}</span>
        </div>
      </div>
      <div class="assigned-person">
        ${employee ? `<img class="avatar" src="${employee.image}" alt="${employee.name}">` : ""}
        <div>
          <div class="person-name">${employee ? employee.shortName : "Unassigned"}</div>
        </div>
      </div>
      <div class="card-actions">
        ${renderControls(dateKey)}
      </div>
    </article>
  `;
}

function renderControls(dateKey) {
  const options = getSelectableEmployees(dateKey);
  return `
    <div class="action-row">
      <select data-action="override-select" data-date="${dateKey}">
        ${options.map((employee) => `
          <option value="${employee.id}" ${state.assignments[dateKey] === employee.id ? "selected" : ""}>${employee.shortName}</option>
        `).join("")}
      </select>
      <div class="button-row">
        <button class="mini-button mini-button--override" type="button" data-action="override" data-date="${dateKey}">Override</button>
        <button class="mini-button mini-button--swap" type="button" data-action="swap" data-date="${dateKey}">Swap</button>
      </div>
    </div>
  `;
}

function renderWeekAvailability(weekKey) {
  const availability = getWeekAvailability(weekKey);
  return ALPHABETICAL_EMPLOYEES.map((employee) => `
    <label class="availability-item">
      <input type="checkbox" data-action="availability-toggle" data-week-key="${weekKey}" data-employee-id="${employee.id}" ${availability[employee.id] ? "checked" : ""}>
      <span>${employee.shortName}</span>
    </label>
  `).join("");
}

function bindAssignmentControls(root) {
  root.querySelectorAll('[data-action="randomize-week"]').forEach((button) => {
    button.addEventListener("click", async () => {
      await randomizeWeekAssignments(button.dataset.weekKey);
    });
  });

  root.querySelectorAll('[data-action="override"]').forEach((button) => {
    button.addEventListener("click", async () => {
      const dateKey = button.dataset.date;
      const select = root.querySelector(`[data-action="override-select"][data-date="${dateKey}"]`);
      await overrideAssignment(dateKey, select.value);
    });
  });

  root.querySelectorAll('[data-action="swap"]').forEach((button) => {
    button.addEventListener("click", () => openSwapDialog(button.dataset.date));
  });
}

function bindAvailabilityControls(root) {
  root.querySelectorAll('[data-action="availability-toggle"]').forEach((checkbox) => {
    checkbox.addEventListener("change", async () => {
      await updateWeekAvailability(checkbox.dataset.weekKey, checkbox.dataset.employeeId, checkbox.checked, checkbox);
    });
  });
}

async function overrideAssignment(dateKey, nextEmployeeId) {
  const previousEmployeeId = state.assignments[dateKey];
  state.assignments[dateKey] = nextEmployeeId;
  syncWeekAssignmentBackups([dateKey]);

  const previousName = previousEmployeeId ? getEmployee(previousEmployeeId).shortName : "Nobody";
  const nextName = getEmployee(nextEmployeeId).shortName;
  const actorName = getEmployee(state.currentUserId).shortName;
  addLog("Override applied", `${actorName} changed ${formatLongDate(dateKey)} from ${previousName} to ${nextName}.`);

  if (await saveSharedState()) {
    render();
  }
}

async function randomizeWeekAssignments(weekKey) {
  const weekDates = getWeekDateKeys(weekKey);
  if (weekDates.length === 0) {
    return;
  }

  const availableIds = Array.from(getAvailableEmployeeIds(weekDates[0]));
  if (availableIds.length === 0) {
    return;
  }

  const previousAssignments = { ...state.assignments };
  const previousBackups = JSON.parse(JSON.stringify(state.weekAssignmentBackups));
  const previousChangeLog = state.changeLog.map((entry) => ({ ...entry }));
  const randomizedAssignments = buildRandomizedWeekAssignments(weekDates, availableIds);

  weekDates.forEach((dateKey) => {
    state.assignments[dateKey] = randomizedAssignments[dateKey];
  });
  syncWeekAssignmentBackups(weekDates);

  addLog(
    "Week randomized",
    `${getEmployee(state.currentUserId).shortName} randomized week ${getWeekNumber(weekKey)} while keeping spacing rules in mind.`
  );

  if (await saveSharedState()) {
    render();
  } else {
    state.assignments = previousAssignments;
    state.weekAssignmentBackups = previousBackups;
    state.changeLog = previousChangeLog;
    render();
  }
}

async function updateWeekAvailability(weekKey, employeeId, isAvailable, checkbox) {
  const availability = getWeekAvailability(weekKey);
  const selectedCount = Object.values(availability).filter(Boolean).length;

  if (!isAvailable && selectedCount <= 1) {
    checkbox.checked = true;
    window.alert("At least one person must remain available for the week.");
    return;
  }

  const previousAssignments = { ...state.assignments };
  const previousChangeLog = state.changeLog.map((entry) => ({ ...entry }));
  const previousBackups = JSON.parse(JSON.stringify(state.weekAssignmentBackups));
  getWeekAssignmentBackup(weekKey);
  availability[employeeId] = isAvailable;

  if (Object.values(availability).every(Boolean)) {
    restoreWeekFromBackup(weekKey);
  } else {
    rebalanceWeekAssignments(weekKey);
  }

  addLog(
    "Availability updated",
    `${getEmployee(state.currentUserId).shortName} marked ${getEmployee(employeeId).shortName} as ${isAvailable ? "available" : "unavailable"} for week ${getWeekNumber(weekKey)}.`
  );

  if (await saveSharedState()) {
    render();
  } else {
    availability[employeeId] = !isAvailable;
    state.assignments = previousAssignments;
    state.changeLog = previousChangeLog;
    state.weekAssignmentBackups = previousBackups;
    render();
  }
}

function openSwapDialog(dateKey) {
  state.pendingSwapDate = dateKey;
  const currentEmployeeId = state.assignments[dateKey];
  const currentEmployee = currentEmployeeId ? getEmployee(currentEmployeeId) : null;
  const currentUser = getEmployee(state.currentUserId);
  const fallbackPartner = EMPLOYEES.find((employee) => employee.id !== currentEmployeeId);
  const defaultPartner = currentUser && currentUser.id !== currentEmployeeId ? currentUser.id : (fallbackPartner ? fallbackPartner.id : currentEmployeeId);

  elements.swapDialogText.textContent = `${formatLongDate(dateKey)} is currently assigned to ${currentEmployee ? currentEmployee.shortName : "nobody"}. Choose the person and date to swap with.`;
  elements.swapPersonSelect.value = defaultPartner;
  refreshSwapDateOptions(dateKey, defaultPartner);
  elements.swapPersonSelect.onchange = () => refreshSwapDateOptions(dateKey, elements.swapPersonSelect.value);
  elements.swapDialog.showModal();
}

function refreshSwapDateOptions(sourceDate, partnerId) {
  const options = state.dateRange
    .filter((dateKey) => dateKey !== sourceDate && state.assignments[dateKey] === partnerId)
    .map((dateKey) => `<option value="${dateKey}">${formatLongDate(dateKey)}</option>`)
    .join("");

  elements.swapDateSelect.innerHTML = options || `<option value="">No assigned dates for this person</option>`;
}

function getTodayAssignment() {
  const todayKey = toKey(new Date());
  if (state.assignments[todayKey]) {
    return { dateKey: todayKey, employeeId: state.assignments[todayKey] };
  }

  const nextDate = state.dateRange.find((dateKey) => dateKey >= todayKey && state.assignments[dateKey]);
  return nextDate ? { dateKey: nextDate, employeeId: state.assignments[nextDate] } : null;
}

function addLog(title, detail) {
  state.changeLog.push({
    title: sanitizeLogText(title),
    detail: sanitizeLogText(detail),
    time: formatTimestamp(new Date())
  });

  if (state.changeLog.length > MAX_CHANGE_LOG_ENTRIES) {
    state.changeLog = state.changeLog.slice(-MAX_CHANGE_LOG_ENTRIES);
  }
}

function sanitizeWeekAvailability(weekAvailability) {
  if (!weekAvailability || typeof weekAvailability !== "object") {
    return {};
  }

  const allowedEmployeeIds = new Set(EMPLOYEES.map((employee) => employee.id));
  return Object.fromEntries(
    Object.entries(weekAvailability).map(([weekKey, availability]) => {
      const safeAvailability = Object.fromEntries(
        Object.entries(availability || {}).filter(([employeeId, isAvailable]) => allowedEmployeeIds.has(employeeId) && typeof isAvailable === "boolean")
      );
      return [weekKey, safeAvailability];
    })
  );
}

function sanitizeWeekAssignmentBackups(weekAssignmentBackups) {
  if (!weekAssignmentBackups || typeof weekAssignmentBackups !== "object") {
    return {};
  }

  return Object.fromEntries(
    Object.entries(weekAssignmentBackups).map(([weekKey, assignments]) => [weekKey, sanitizeAssignments(assignments)])
  );
}

function hasStaleDates(assignments) {
  const allowedDates = new Set(state.dateRange);
  return Object.keys(assignments).some((dateKey) => !allowedDates.has(dateKey));
}

function getRolloverBackupLabel() {
  return `pre-rollover-${toKey(getMonday(new Date()))}`;
}

function formatBackupStamp(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}-${String(date.getHours()).padStart(2, "0")}${String(date.getMinutes()).padStart(2, "0")}`;
}

async function createBackupOnServer(label, logSuccess = true) {
  try {
    const response = await fetch(API_BACKUP_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ label })
    });

    if (!response.ok) {
      const message = await response.text();
      throw new Error(message || `Server returned ${response.status}`);
    }

    const payload = await response.json();
    if (logSuccess) {
      addLog("Backup created", `Backup saved as ${payload.fileName}.`);
      await saveSharedState();
    }
    return payload;
  } catch (error) {
    state.serverError = `Backup creation failed on the shared server.${error && error.message ? ` ${error.message}` : ""}`;
    render();
    return null;
  }
}

async function createManualBackup() {
  await createBackupOnServer(`manual-${formatBackupStamp(new Date())}`);
}

function sanitizeAssignments(assignments) {
  if (!assignments || typeof assignments !== "object") {
    return {};
  }

  const allowedEmployeeIds = new Set(EMPLOYEES.map((employee) => employee.id));
  return Object.fromEntries(
    Object.entries(assignments).filter(([dateKey, employeeId]) => typeof dateKey === "string" && allowedEmployeeIds.has(employeeId))
  );
}

function sanitizeChangeLog(changeLog) {
  if (!Array.isArray(changeLog)) {
    return [];
  }

  return changeLog
    .filter((entry) => entry && typeof entry.title === "string" && typeof entry.detail === "string" && typeof entry.time === "string")
    .map((entry) => ({
      title: sanitizeLogText(entry.title),
      detail: sanitizeLogText(entry.detail),
      time: sanitizeLogText(entry.time)
    }))
    .slice(-MAX_CHANGE_LOG_ENTRIES);
}

function sanitizeLogText(value) {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  return text.length > MAX_CHANGE_LOG_TEXT_LENGTH ? `${text.slice(0, MAX_CHANGE_LOG_TEXT_LENGTH - 1)}...` : text;
}

function loadLocalValue(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function getEmployee(employeeId) {
  return EMPLOYEES.find((employee) => employee.id === employeeId);
}

function getWeekKey(dateKey) {
  return toKey(getMonday(new Date(dateKey)));
}

function getWeekDateKeys(weekKey) {
  return state.dateRange.filter((dateKey) => getWeekKey(dateKey) === weekKey);
}

function getWeekAvailability(weekKey) {
  if (!state.weekAvailability[weekKey]) {
    state.weekAvailability[weekKey] = Object.fromEntries(EMPLOYEES.map((employee) => [employee.id, true]));
  }

  for (const employee of EMPLOYEES) {
    if (typeof state.weekAvailability[weekKey][employee.id] !== "boolean") {
      state.weekAvailability[weekKey][employee.id] = true;
    }
  }

  return state.weekAvailability[weekKey];
}

function getWeekAssignmentBackup(weekKey) {
  if (!state.weekAssignmentBackups[weekKey]) {
    syncWeekAssignmentBackups(getWeekDateKeys(weekKey));
  }

  return state.weekAssignmentBackups[weekKey] || {};
}

function getAvailableEmployeeIds(dateKey) {
  const availability = getWeekAvailability(getWeekKey(dateKey));
  const availableIds = EMPLOYEES.filter((employee) => availability[employee.id]).map((employee) => employee.id);
  return new Set(availableIds.length > 0 ? availableIds : EMPLOYEES.map((employee) => employee.id));
}

function getSelectableEmployees(dateKey) {
  const allowedIds = getAvailableEmployeeIds(dateKey);
  return EMPLOYEES.filter((employee) => allowedIds.has(employee.id));
}

function syncWeekAssignmentBackups(dateKeys) {
  const touchedWeekKeys = new Set(dateKeys.map((dateKey) => getWeekKey(dateKey)));
  touchedWeekKeys.forEach((weekKey) => {
    state.weekAssignmentBackups[weekKey] = Object.fromEntries(
      getWeekDateKeys(weekKey)
        .map((dateKey) => [dateKey, state.assignments[dateKey]])
        .filter(([, employeeId]) => typeof employeeId === "string")
    );
  });
}

function countAssignments(assignments) {
  const counts = Object.fromEntries(EMPLOYEES.map((employee) => [employee.id, 0]));
  Object.values(assignments).forEach((employeeId) => {
    if (counts[employeeId] !== undefined) {
      counts[employeeId] += 1;
    }
  });
  return counts;
}

function isAutoSchedulingExcluded(employeeId) {
  return AUTO_SCHEDULING_EXCLUDED_EMPLOYEE_IDS.has(employeeId);
}

function getBalancingCount(employeeId, counts, baselineCount) {
  if (isAutoSchedulingExcluded(employeeId)) {
    return baselineCount;
  }
  return counts[employeeId] || 0;
}

function buildRandomizedWeekAssignments(weekDates, availableIds) {
  const outsideAssignments = { ...state.assignments };
  weekDates.forEach((dateKey) => {
    delete outsideAssignments[dateKey];
  });

  const candidateAssignments = {};
  weekDates.forEach((dateKey) => {
    candidateAssignments[dateKey] = chooseRandomWeekEmployee(dateKey, availableIds, outsideAssignments, candidateAssignments);
  });

  return candidateAssignments;
}

function chooseRandomWeekEmployee(dateKey, availableIds, outsideAssignments, candidateAssignments) {
  const weightedCandidates = availableIds.map((employeeId) => {
    const mergedAssignments = { ...outsideAssignments, ...candidateAssignments, [dateKey]: employeeId };
    const margin = getAssignmentMargin(dateKey, employeeId, mergedAssignments);
    const weeklyCount = Object.values(candidateAssignments).filter((assignedId) => assignedId === employeeId).length;
    let weight = 1;

    weight *= Math.max(margin.previousGap, 1);
    weight *= Math.max(margin.nextGap, 1);
    weight /= 1 + weeklyCount * 2.5;

    if (margin.previousGap === 1) {
      weight *= 0.03;
    }

    if (margin.nextGap === 1) {
      weight *= 0.03;
    }

    if (margin.previousGap === 2) {
      weight *= 0.45;
    }

    if (margin.nextGap === 2) {
      weight *= 0.45;
    }

    return {
      employeeId,
      weight: Math.max(weight, 0.001)
    };
  });

  return pickWeightedEmployee(weightedCandidates);
}

function pickWeightedEmployee(weightedCandidates) {
  const totalWeight = weightedCandidates.reduce((sum, candidate) => sum + candidate.weight, 0);
  if (totalWeight <= 0) {
    return weightedCandidates[Math.floor(Math.random() * weightedCandidates.length)].employeeId;
  }

  let threshold = Math.random() * totalWeight;
  for (const candidate of weightedCandidates) {
    threshold -= candidate.weight;
    if (threshold <= 0) {
      return candidate.employeeId;
    }
  }

  return weightedCandidates[weightedCandidates.length - 1].employeeId;
}

function selectBestEmployeeForDate(dateKey, assignments, allowedEmployeeIds, usage = null, previousEmployeeId = null, fallbackIndex = null) {
  const dateIndex = fallbackIndex ?? state.dateRange.indexOf(dateKey);
  const prevDate = dateIndex > 0 ? state.dateRange[dateIndex - 1] : null;
  const nextDate = dateIndex >= 0 && dateIndex < state.dateRange.length - 1 ? state.dateRange[dateIndex + 1] : null;
  const previousAssigned = prevDate ? assignments[prevDate] : null;
  const nextAssigned = nextDate ? assignments[nextDate] : null;
  const counts = usage || countAssignments(assignments);
  const includedCounts = EMPLOYEES
    .filter((employee) => !isAutoSchedulingExcluded(employee.id))
    .map((employee) => counts[employee.id] || 0);
  const baselineCount = includedCounts.length > 0 ? Math.max(...includedCounts) : 0;
  const candidates = EMPLOYEES.filter((employee) => allowedEmployeeIds.has(employee.id));
  const pool = candidates.length > 0 ? candidates : EMPLOYEES;

  return pool
    .map((employee, poolIndex) => ({
      employee,
      score:
        getBalancingCount(employee.id, counts, baselineCount) +
        (employee.id === previousEmployeeId ? 4 : 0) +
        (employee.id === previousAssigned ? 100 : 0) +
        (employee.id === nextAssigned ? 100 : 0) +
        Math.random() * 0.15 +
        ((dateIndex + poolIndex + employee.shortName.length) % 11) * 0.01
    }))
    .sort((a, b) => a.score - b.score)[0].employee;
}

function restoreWeekFromBackup(weekKey) {
  const backup = getWeekAssignmentBackup(weekKey);
  for (const dateKey of getWeekDateKeys(weekKey)) {
    if (backup[dateKey]) {
      state.assignments[dateKey] = backup[dateKey];
    }
  }
}

function rebalanceWeekAssignments(weekKey, options = {}) {
  const { preferBackup = true } = options;
  const weekDates = getWeekDateKeys(weekKey);
  const availableIds = Array.from(getAvailableEmployeeIds(weekDates[0]));
  const backup = getWeekAssignmentBackup(weekKey);
  const outsideAssignments = { ...state.assignments };

  weekDates.forEach((dateKey) => {
    delete outsideAssignments[dateKey];
  });

  let bestScore = Number.NEGATIVE_INFINITY;
  let bestAssignments = null;

  function search(index, candidateAssignments) {
    if (index === weekDates.length) {
      const mergedAssignments = { ...outsideAssignments, ...candidateAssignments };
      const score = scoreWeekAssignments(weekDates, candidateAssignments, backup, mergedAssignments, availableIds.length, preferBackup);
      if (score > bestScore) {
        bestScore = score;
        bestAssignments = { ...candidateAssignments };
      }
      return;
    }

    const dateKey = weekDates[index];
    const orderedCandidates = [...availableIds].sort((leftId, rightId) => {
      if (backup[dateKey] === leftId) {
        return -1;
      }
      if (backup[dateKey] === rightId) {
        return 1;
      }
      return Math.random() - 0.5;
    });

    orderedCandidates.forEach((employeeId) => {
      candidateAssignments[dateKey] = employeeId;
      search(index + 1, candidateAssignments);
    });
  }

  search(0, {});

  if (bestAssignments) {
    weekDates.forEach((dateKey) => {
      state.assignments[dateKey] = bestAssignments[dateKey];
    });
  }
}

function scoreWeekAssignments(weekDates, candidateAssignments, backupAssignments, allAssignments, availableCount, preferBackup) {
  const counts = countAssignments(candidateAssignments);
  let score = 0;

  for (const dateKey of weekDates) {
    const employeeId = candidateAssignments[dateKey];

    if (preferBackup && backupAssignments[dateKey] === employeeId) {
      score += 45;
    }

    const margin = getAssignmentMargin(dateKey, employeeId, allAssignments);
    score += margin.previousGap * 8;
    score += margin.nextGap * 8;

    if (margin.previousGap === 1) {
      score -= 500;
    }

    if (margin.nextGap === 1) {
      score -= 500;
    }
  }

  const distinctEmployees = Object.values(candidateAssignments).filter(Boolean);
  score += new Set(distinctEmployees).size * 70;

  EMPLOYEES.forEach((employee) => {
    const count = counts[employee.id] || 0;
    score -= count * count * 55;
    if (availableCount >= weekDates.length && count > 1) {
      score -= (count - 1) * 350;
    }
  });

  score += Math.random();
  return score;
}

function getAssignmentMargin(dateKey, employeeId, assignments) {
  const index = state.dateRange.indexOf(dateKey);
  let previousGap = state.dateRange.length;
  let nextGap = state.dateRange.length;

  for (let pointer = index - 1; pointer >= 0; pointer -= 1) {
    if (assignments[state.dateRange[pointer]] === employeeId) {
      previousGap = index - pointer;
      break;
    }
  }

  for (let pointer = index + 1; pointer < state.dateRange.length; pointer += 1) {
    if (assignments[state.dateRange[pointer]] === employeeId) {
      nextGap = pointer - index;
      break;
    }
  }

  return { previousGap, nextGap };
}

function getMonday(date) {
  const copy = new Date(date);
  const day = copy.getDay();
  const delta = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + delta);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function toKey(date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function formatWeekday(date) {
  return date.toLocaleDateString("en-GB", { weekday: "long" });
}

function formatShortDate(dateKey) {
  return new Date(dateKey).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

function formatLongDate(dateKey) {
  return new Date(dateKey).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

function formatTimestamp(date) {
  return date.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function getWeekNumber(dateKey) {
  const date = new Date(dateKey);
  const target = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNumber = target.getUTCDay() || 7;
  target.setUTCDate(target.getUTCDate() + 4 - dayNumber);
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  return Math.ceil((((target - yearStart) / 86400000) + 1) / 7);
}
