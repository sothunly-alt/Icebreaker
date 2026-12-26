import { STATEMENTS } from "../config/statements.js";

const DEVICE_KEY = "startup-bingo-device";
const CARD_KEY = "find-someone-sheet";

export function getDeviceId() {
  try {
    const existing = localStorage.getItem(DEVICE_KEY);
    if (existing) return existing;
    const id = crypto.randomUUID();
    localStorage.setItem(DEVICE_KEY, id);
    return id;
  } catch {
    return crypto.randomUUID();
  }
}

export function emptySheet() {
  return {
    playerName: "",
    started: false,
    startedAt: 0,
    names: Array(STATEMENTS.length).fill(""),
    submitted: false,
  };
}

export function loadSheet() {
  try {
    const raw = localStorage.getItem(CARD_KEY);
    if (!raw) return emptySheet();
    const data = JSON.parse(raw);
    const playerName = typeof data.playerName === "string" ? data.playerName : "";
    const names =
      Array.isArray(data.names) && data.names.length === STATEMENTS.length
        ? data.names.map((name) => (typeof name === "string" ? name : ""))
        : Array(STATEMENTS.length).fill("");
    return {
      playerName,
      started: Boolean(data.started) && playerName.trim().length > 0,
      startedAt: Number(data.startedAt) || 0,
      names,
      submitted: Boolean(data.submitted),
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
