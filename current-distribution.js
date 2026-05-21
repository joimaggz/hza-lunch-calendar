const EMPLOYEES = [
  {
    id: "dan-zohar",
    shortName: "Dan",
    image: "https://static.wixstatic.com/media/08aa82_68c66193a3c740debebd2637be4d58ec~mv2.jpg/v1/crop/x_438,y_0,w_605,h_800/fill/w_224,h_299,al_c,q_90,usm_0.66_1.00_0.01,enc_avif,quality_auto/08aa82_68c66193a3c740debebd2637be4d58ec~mv2.jpg"
  },
  {
    id: "gudrun-jona-arinbjarnardottir",
    shortName: "Gudrun",
    image: "https://static.wixstatic.com/media/08aa82_0634044283624067b422c86b02ace8a8~mv2.jpg/v1/crop/x_2,y_0,w_2946,h_3932/fill/w_224,h_299,al_c,q_90,usm_0.66_1.00_0.01,enc_avif,quality_auto/Gudrun%202024.jpg"
  },
  {
    id: "sophie-dorn",
    shortName: "Sophie",
    image: "https://static.wixstatic.com/media/08aa82_1680af3630244e76988954fc843cf473~mv2.jpg/v1/crop/x_2,y_0,w_2946,h_3932/fill/w_224,h_299,al_c,q_90,usm_0.66_1.00_0.01,enc_avif,quality_auto/Sophie%202024.jpg"
  },
  {
    id: "marit-justine-haugen",
    shortName: "Marit",
    image: "https://static.wixstatic.com/media/08aa82_e5065e2e615d4e31bcc260011710e6df~mv2.jpg/v1/crop/x_294,y_22,w_568,h_756/fill/w_224,h_299,al_c,q_90,usm_0.66_1.00_0.01,enc_avif,quality_auto/08aa82_e5065e2e615d4e31bcc260011710e6df~mv2.jpg"
  },
  {
    id: "johann-magnus-kjartansson",
    shortName: "Johann",
    image: "https://static.wixstatic.com/media/08aa82_3c008775ca6c4a8abe99f6773b79f6a9~mv2.jpg/v1/crop/x_384,y_0,w_665,h_800/fill/w_224,h_299,al_c,q_90,usm_0.66_1.00_0.01,enc_avif,quality_auto/08aa82_3c008775ca6c4a8abe99f6773b79f6a9~mv2.jpg"
  },
  {
    id: "veronika-scerbanovska",
    shortName: "Veronika",
    image: "https://static.wixstatic.com/media/08aa82_3c68968fc9db47cea4655f1c2fb1d2cf~mv2.jpg/v1/crop/x_1,y_0,w_2222,h_2967/fill/w_224,h_299,al_c,q_90,usm_0.66_1.00_0.01,enc_avif,quality_auto/Veronika.jpg"
  },
  {
    id: "aleksandra-volfova",
    shortName: "Aleksandra",
    image: "https://static.wixstatic.com/media/08aa82_c8c1e195a130479698337c50d367bfc8~mv2.jpg/v1/crop/x_2,y_0,w_2946,h_3932/fill/w_224,h_299,al_c,q_90,usm_0.66_1.00_0.01,enc_avif,quality_auto/aleksandra%202024.jpg"
  },
  {
    id: "marco-boella",
    shortName: "Marco",
    image: "https://static.wixstatic.com/media/08aa82_a4ca27647817487d94c5e68ecd9631ec~mv2.jpg/v1/crop/x_281,y_0,w_602,h_800/fill/w_224,h_299,al_c,q_90,usm_0.66_1.00_0.01,enc_avif,quality_auto/08aa82_a4ca27647817487d94c5e68ecd9631ec~mv2.jpg"
  },
  {
    id: "froya",
    shortName: "Frøya",
    image: "https://static.wixstatic.com/media/08aa82_04ba5327208a49eaa178e32ee8bee4da~mv2.jpg/v1/crop/x_2,y_0,w_2946,h_3932/fill/w_224,h_299,al_c,q_90,usm_0.66_1.00_0.01,enc_avif,quality_auto/fr%C3%B8ya%201.jpg"
  }
];

const ALPHABETICAL_EMPLOYEES = [...EMPLOYEES].sort((left, right) =>
  left.shortName.localeCompare(right.shortName, "nb")
);

const chartRoot = document.getElementById("chartRoot");
const summaryRoot = document.getElementById("summaryRoot");
const listRoot = document.getElementById("listRoot");

init();

async function init() {
  try {
    const response = await fetch("/api/state", { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`Server returned ${response.status}`);
    }

    const state = await response.json();
    renderCurrentDistribution(state);
  } catch (error) {
    chartRoot.innerHTML = `<p class="empty">Could not load the shared plan from the local server.</p>`;
    summaryRoot.innerHTML = `<p class="empty">Start the local server to analyze the current distribution.</p>`;
    listRoot.innerHTML = `<p class="empty">No current long-term data available.</p>`;
  }
}

function renderCurrentDistribution(state) {
  const assignments = state && typeof state.assignments === "object" ? state.assignments : {};
  const currentWeekKey = getWeekKey(toKey(new Date()));
  const longTermDates = Object.keys(assignments)
    .filter((dateKey) => getWeekKey(dateKey) !== currentWeekKey)
    .sort();

  if (longTermDates.length === 0) {
    chartRoot.innerHTML = `<p class="empty">No future long-term assignments are saved yet.</p>`;
    summaryRoot.innerHTML = `<p class="empty">Generate or save a long-term plan first.</p>`;
    listRoot.innerHTML = `<p class="empty">No future long-term assignments are saved yet.</p>`;
    return;
  }

  const totals = Object.fromEntries(EMPLOYEES.map((employee) => [employee.id, 0]));
  longTermDates.forEach((dateKey) => {
    const employeeId = assignments[dateKey];
    if (totals[employeeId] !== undefined) {
      totals[employeeId] += 1;
    }
  });

  const sortedByTotal = [...ALPHABETICAL_EMPLOYEES]
    .map((employee) => ({ ...employee, total: totals[employee.id] || 0 }))
    .sort((left, right) => right.total - left.total || left.shortName.localeCompare(right.shortName, "nb"));

  renderChart(totals);
  renderSummary(sortedByTotal, longTermDates);
  renderRanking(sortedByTotal);
}

function renderChart(totals) {
  const data = ALPHABETICAL_EMPLOYEES.map((employee) => ({
    ...employee,
    total: totals[employee.id] || 0
  }));

  const maxValue = Math.max(...data.map((item) => item.total), 1);
  const yAxisLabels = Array.from({ length: 6 }, (_, index) => Math.round(maxValue - (maxValue / 5) * index));

  chartRoot.innerHTML = `
    <div class="chart-wrap">
      <div class="y-axis">
        ${yAxisLabels.map((label) => `<span>${label}</span>`).join("")}
      </div>
      <div class="chart">
        ${data.map((item) => `
          <div class="bar-col">
            <div class="bar-value">${item.total}</div>
            <div class="bar" style="height:${Math.max((item.total / maxValue) * 280, item.total > 0 ? 14 : 6)}px"></div>
          </div>
        `).join("")}
      </div>
      <div class="y-axis-spacer" aria-hidden="true"></div>
      <div class="chart-labels">
        ${data.map((item) => `
          <div class="bar-meta">
            <div class="bar-label">${item.shortName}</div>
            <img class="bar-avatar" src="${item.image}" alt="${item.shortName}">
          </div>
        `).join("")}
      </div>
    </div>
  `;
}

function renderSummary(sortedByTotal, longTermDates) {
  const values = sortedByTotal.map((item) => item.total);
  const max = Math.max(...values);
  const min = Math.min(...values);
  const range = max - min;
  const average = longTermDates.length / EMPLOYEES.length;

  summaryRoot.innerHTML = `
    <article class="summary-item">
      <strong>Assigned Days</strong>
      <span>${longTermDates.length}</span>
    </article>
    <article class="summary-item">
      <strong>Highest Load</strong>
      <span>${sortedByTotal[0].shortName} · ${sortedByTotal[0].total}</span>
    </article>
    <article class="summary-item">
      <strong>Lowest Load</strong>
      <span>${sortedByTotal[sortedByTotal.length - 1].shortName} · ${sortedByTotal[sortedByTotal.length - 1].total}</span>
    </article>
    <article class="summary-item">
      <strong>Spread</strong>
      <span>${range}</span>
    </article>
    <article class="summary-item">
      <strong>Average Per Person</strong>
      <span>${average.toFixed(1)}</span>
    </article>
  `;
}

function renderRanking(sortedByTotal) {
  listRoot.innerHTML = sortedByTotal.map((employee) => `
    <article class="list-item">
      <img class="list-avatar" src="${employee.image}" alt="${employee.shortName}">
      <div class="list-name">${employee.shortName}</div>
      <div class="list-value">${employee.total} duties</div>
    </article>
  `).join("");
}

function toKey(date) {
  return date.toISOString().slice(0, 10);
}

function getWeekKey(dateKey) {
  const date = new Date(`${dateKey}T12:00:00`);
  const day = date.getDay();
  const delta = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + delta);
  return toKey(date);
}
