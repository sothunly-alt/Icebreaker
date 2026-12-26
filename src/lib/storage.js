import { SHEET_SIZE, pickStatements } from "../config/statements.js";

const DEVICE_KEY = "startup-bingo-device";
const CARD_KEY = "find-someone-sheet";

export function getDeviceId() {
  try {
    const existing = localStorage.getItem(DEVICE_KEY);
    if (existing) return existing;
    return resetDeviceId();
  } catch {
    return crypto.randomUUID();
  }
}

export function resetDeviceId() {
  const id = crypto.randomUUID();
  try {
    localStorage.setItem(DEVICE_KEY, id);
  } catch {
    // The new id still works for this visit if storage is blocked.
  }
  return id;
}

export function emptySheet() {
  return {
    playerName: "",
    started: false,
    startedAt: 0,
    statements: pickStatements(),
    names: Array(SHEET_SIZE).fill(""),
    submitted: false,
  };
}

function savedStatements(value) {
  return (
    Array.isArray(value) &&
    value.length === SHEET_SIZE &&
    value.every((item) => typeof item === "string" && item.trim().length > 0)
  );
}

export function loadSheet() {
  try {
    const raw = localStorage.getItem(CARD_KEY);
    if (!raw) return emptySheet();
    const data = JSON.parse(raw);
    const playerName = typeof data.playerName === "string" ? data.playerName : "";
    const keep = savedStatements(data.statements);
    const statements = keep ? data.statements : pickStatements();
    const names =
      keep && Array.isArray(data.names) && data.names.length === SHEET_SIZE
        ? data.names.map((name) => (typeof name === "string" ? name : ""))
        : Array(SHEET_SIZE).fill("");
    return {
      playerName,
      started: Boolean(data.started) && playerName.trim().length > 0,
      startedAt: Number(data.startedAt) || 0,
      statements,
      names,
      submitted: Boolean(data.submitted) && keep,
    };
  } catch {
    return emptySheet();
  }
}

export function saveSheet(sheet) {
  try {
    localStorage.setItem(CARD_KEY, JSON.stringify(sheet));
  } catch {
    // Private mode can block storage. The sheet still lives in memory this visit.
  }
}
