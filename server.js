const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { URL } = require("node:url");

const root = __dirname;
const seedDataDir = path.join(root, "data");
const dataDir = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : seedDataDir;
const backupDir = path.join(dataDir, "backups");
const statePath = path.join(dataDir, "state.json");
const weeklyResultsPath = path.join(dataDir, "weekly-results.json");
const logPath = path.join(dataDir, "server.log");
const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || "0.0.0.0";

const MAX_CHANGE_LOG_ENTRIES = 20;
const MAX_CHANGE_LOG_TEXT_LENGTH = 240;

function ensureStoragePaths() {
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(backupDir, { recursive: true });
  seedFileIfMissing("state.json", JSON.stringify(newDefaultState(), null, 2));
  seedFileIfMissing("weekly-results.json", "[]");
  seedBackupsIfMissing();
}

function seedFileIfMissing(fileName, fallbackContent) {
  const targetPath = path.join(dataDir, fileName);
  if (fs.existsSync(targetPath)) {
    return;
  }

  const sourcePath = path.join(seedDataDir, fileName);
  if (dataDir !== seedDataDir && fs.existsSync(sourcePath)) {
    fs.copyFileSync(sourcePath, targetPath);
    return;
  }

  fs.writeFileSync(targetPath, fallbackContent, "utf8");
}

function seedBackupsIfMissing() {
  if (dataDir === seedDataDir) {
    return;
  }

  const seedBackupDir = path.join(seedDataDir, "backups");
  if (!fs.existsSync(seedBackupDir) || fs.readdirSync(backupDir).length > 0) {
    return;
  }

  for (const fileName of fs.readdirSync(seedBackupDir)) {
    const sourcePath = path.join(seedBackupDir, fileName);
    const targetPath = path.join(backupDir, fileName);
    if (fs.statSync(sourcePath).isFile()) {
      fs.copyFileSync(sourcePath, targetPath);
    }
  }
}

function newDefaultState() {
  return {
    assignments: {},
    changeLog: [],
    weekAvailability: {},
    weekAssignmentBackups: {}
  };
}

function safeLogText(value) {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  return text.length > MAX_CHANGE_LOG_TEXT_LENGTH ? `${text.slice(0, MAX_CHANGE_LOG_TEXT_LENGTH - 1)}...` : text;
}

function safeChangeLog(changeLog) {
  if (!Array.isArray(changeLog)) {
    return [];
  }

  return changeLog
    .filter((entry) => entry && typeof entry.title === "string" && typeof entry.detail === "string" && typeof entry.time === "string")
    .map((entry) => ({
      title: safeLogText(entry.title),
      detail: safeLogText(entry.detail),
      time: safeLogText(entry.time)
    }))
    .slice(-MAX_CHANGE_LOG_ENTRIES);
}

function readJsonFile(filePath, fallback) {
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/, ""));
  } catch {
    writeJsonFile(filePath, fallback);
    return fallback;
  }
}

function writeJsonFile(filePath, value) {
  ensureStoragePaths();
  const tempPath = `${filePath}.${process.pid}.tmp`;
  fs.writeFileSync(tempPath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
  fs.renameSync(tempPath, filePath);
}

function readState() {
  ensureStoragePaths();
  const state = readJsonFile(statePath, newDefaultState());
  return sanitizeState(state);
}

function sanitizeState(state) {
  return {
    assignments: state && typeof state.assignments === "object" && !Array.isArray(state.assignments) ? state.assignments : {},
    changeLog: safeChangeLog(state && state.changeLog),
    weekAvailability: state && typeof state.weekAvailability === "object" && !Array.isArray(state.weekAvailability) ? state.weekAvailability : {},
    weekAssignmentBackups:
      state && typeof state.weekAssignmentBackups === "object" && !Array.isArray(state.weekAssignmentBackups) ? state.weekAssignmentBackups : {}
  };
}

function writeState(state) {
  writeJsonFile(statePath, sanitizeState(state));
}

function readWeeklyResults() {
  ensureStoragePaths();
  const weeklyResults = readJsonFile(weeklyResultsPath, []);
  if (Array.isArray(weeklyResults)) {
    return weeklyResults;
  }
  return weeklyResults && typeof weeklyResults === "object" ? [weeklyResults] : [];
}

function writeWeeklyResults(entries) {
  writeJsonFile(weeklyResultsPath, Array.isArray(entries) ? entries : []);
}

function mondayKey(date) {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  const day = copy.getDay();
  const delta = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + delta);
  return toKey(copy);
}

function toKey(date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function weekDatesFromKey(weekKey) {
  const start = new Date(`${weekKey}T00:00:00`);
  return Array.from({ length: 5 }, (_, index) => {
    const date = new Date(start);
    date.setDate(date.getDate() + index);
    return toKey(date);
  });
}

function saveWeeklySnapshot(state, label) {
  if (!label.startsWith("pre-rollover-")) {
    return null;
  }

  const currentWeekKey = mondayKey(new Date());
  const staleWeekKeys = [...new Set(Object.keys(state.assignments).map((dateKey) => mondayKey(new Date(`${dateKey}T00:00:00`))))]
    .filter((weekKey) => weekKey < currentWeekKey)
    .sort();

  if (staleWeekKeys.length === 0) {
    return null;
  }

  const targetWeekKey = staleWeekKeys[0];
  const existingEntries = readWeeklyResults();
  if (existingEntries.some((entry) => entry.weekKey === targetWeekKey)) {
    return null;
  }

  const tally = {};
  const assignments = weekDatesFromKey(targetWeekKey)
    .map((dateKey) => {
      const employeeId = state.assignments[dateKey];
      if (!employeeId) {
        return null;
      }
      tally[employeeId] = (tally[employeeId] || 0) + 1;
      return { date: dateKey, employeeId };
    })
    .filter(Boolean);

  const entry = {
    weekKey: targetWeekKey,
    capturedAt: new Date().toISOString().slice(0, 19),
    assignments,
    tally
  };

  writeWeeklyResults([...existingEntries, entry]);
  return entry;
}

function backupFileName(label) {
  const safeLabel = String(label || "manual").replace(/[^a-zA-Z0-9_-]/g, "-");
  const stamp = toBackupStamp(new Date());
  return `state-backup-${stamp}-${safeLabel}.json`;
}

function toBackupStamp(date) {
  const pad = (value) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

function writeBackup(label) {
  ensureStoragePaths();
  const fileName = backupFileName(label);
  const targetPath = path.join(backupDir, fileName);
  fs.copyFileSync(statePath, targetPath);
  return { fileName, path: targetPath };
}

function rolloverBackupMaintenance() {
  const state = readState();
  const currentWeekKey = mondayKey(new Date());
  const hasStaleDates = Object.keys(state.assignments).some((dateKey) => dateKey < currentWeekKey);
  if (!hasStaleDates) {
    return null;
  }

  const label = `pre-rollover-${currentWeekKey}`;
  const hasBackup = fs.readdirSync(backupDir).some((fileName) => fileName.endsWith(`${label}.json`));
  const backup = hasBackup ? null : writeBackup(label);
  let snapshot = null;

  try {
    snapshot = saveWeeklySnapshot(state, label);
  } catch (error) {
    writeServerLog(`Weekly snapshot maintenance failed: ${error.message}`);
  }

  if (backup) {
    writeServerLog(`Created automatic rollover backup ${backup.fileName}`);
  }
  if (snapshot) {
    writeServerLog(`Saved weekly snapshot for ${snapshot.weekKey}`);
  }

  return { backup, snapshot };
}

function writeServerLog(message) {
  try {
    ensureStoragePaths();
    fs.appendFileSync(logPath, `${new Date().toISOString().slice(0, 19)} ${message}\n`, "utf8");
  } catch {
  }
}

function sendJson(response, statusCode, payload) {
  const body = JSON.stringify(payload);
  response.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body)
  });
  response.end(body);
}

function sendText(response, statusCode, text) {
  response.writeHead(statusCode, {
    "Content-Type": "text/plain; charset=utf-8",
    "Content-Length": Buffer.byteLength(text)
  });
  response.end(text);
}

function contentType(filePath) {
  const extension = path.extname(filePath).toLowerCase();
  return {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".svg": "image/svg+xml"
  }[extension] || "application/octet-stream";
}

function safeStaticPath(requestPath) {
  const relativePath = requestPath === "/" ? "index.html" : decodeURIComponent(requestPath.replace(/^\/+/, ""));
  const candidate = path.resolve(root, relativePath);
  return candidate.startsWith(root) ? candidate : null;
}

function readRequestBody(request) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    request.on("data", (chunk) => chunks.push(chunk));
    request.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    request.on("error", reject);
  });
}

async function handleRequest(request, response) {
  const requestUrl = new URL(request.url, `http://${request.headers.host || "localhost"}`);
  const requestPath = requestUrl.pathname;

  try {
    if (request.method === "GET" && requestPath === "/api/state") {
      rolloverBackupMaintenance();
      writeServerLog("GET /api/state");
      sendJson(response, 200, readState());
      return;
    }

    if (request.method === "GET" && requestPath === "/api/weekly-results") {
      writeServerLog("GET /api/weekly-results");
      sendJson(response, 200, readWeeklyResults());
      return;
    }

    if (request.method === "GET" && requestPath === "/healthz") {
      sendJson(response, 200, { ok: true });
      return;
    }

    if (request.method === "POST" && requestPath === "/api/state") {
      const body = await readRequestBody(request);
      writeServerLog(`POST /api/state body-length=${body.length}`);
      const incoming = body.trim() ? JSON.parse(body) : {};
      const nextState = sanitizeState(incoming);
      writeState(nextState);
      writeServerLog(
        `Saved state with ${Object.keys(nextState.assignments).length} assignments, ${nextState.changeLog.length} log entries, ` +
          `${Object.keys(nextState.weekAvailability).length} week-availability blocks, and ` +
          `${Object.keys(nextState.weekAssignmentBackups).length} week backups`
      );
      sendJson(response, 200, nextState);
      return;
    }

    if (request.method === "POST" && requestPath === "/api/backup") {
      const body = await readRequestBody(request);
      const incoming = body.trim() ? JSON.parse(body) : {};
      const label = String(incoming.label || "manual");
      writeServerLog(`POST /api/backup label=${label}`);
      const stateBeforeBackup = readState();
      const backup = writeBackup(label);
      let snapshot = null;
      try {
        snapshot = saveWeeklySnapshot(stateBeforeBackup, label);
      } catch (error) {
        writeServerLog(`Weekly snapshot skipped during backup ${label}: ${error.message}`);
      }
      writeServerLog(`Created backup ${backup.fileName}`);
      sendJson(response, 200, {
        fileName: backup.fileName,
        path: backup.path,
        snapshotWeekKey: snapshot ? snapshot.weekKey : null
      });
      return;
    }

    if (request.method !== "GET") {
      sendText(response, 405, "Method not allowed.");
      return;
    }

    const filePath = safeStaticPath(requestPath);
    if (!filePath || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
      sendText(response, 404, "Not found.");
      return;
    }

    response.writeHead(200, { "Content-Type": contentType(filePath) });
    fs.createReadStream(filePath).pipe(response);
  } catch (error) {
    writeServerLog(`Request failed: ${error.message}`);
    if (!response.headersSent) {
      sendText(response, 500, `Server error: ${error.message}`);
    } else {
      response.destroy(error);
    }
  }
}

ensureStoragePaths();
rolloverBackupMaintenance();

http.createServer(handleRequest).listen(port, host, () => {
  writeServerLog(`Node server started on ${host}:${port} from ${root}; data=${dataDir}`);
  console.log(`HZA Lunch Calendar server listening on http://${host}:${port}`);
});
