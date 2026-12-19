import { CARD_SIZE, pickStatements } from "../config/statements.js";

const DEVICE_KEY = "startup-bingo-device";
const CARD_KEY = "startup-bingo-card";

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

export function emptyCard() {
  return {
    playerName: "",
    named: false,
    statements: pickStatements(),
    chosen: Array(CARD_SIZE).fill(false),
    submitted: false,
  };
}

function savedStatements(value) {
  return (
    Array.isArray(value) &&
    value.length === CARD_SIZE &&
    value.every((item) => typeof item === "string" && item.trim().length > 0)
  );
}

export function loadCard() {
  try {
    const raw = localStorage.getItem(CARD_KEY);
    if (!raw) return emptyCard();
    const data = JSON.parse(raw);
    const playerName = typeof data.playerName === "string" ? data.playerName : "";
    const keepStatements = savedStatements(data.statements);
    const statements = keepStatements ? data.statements : pickStatements();
    const chosen =
      keepStatements && Array.isArray(data.chosen) && data.chosen.length === CARD_SIZE
        ? data.chosen.map((value) => value === true)
        : Array(CARD_SIZE).fill(false);
    return {
      playerName,
      named: Boolean(data.named) && playerName.trim().length > 0,
      statements,
      chosen,
      submitted: Boolean(data.submitted) && keepStatements,
    };
  } catch {
    return emptyCard();
  }
}

export function saveCard(card) {
  try {
    localStorage.setItem(CARD_KEY, JSON.stringify(card));
  } catch {
    // Private mode can block storage. The card still lives in memory this visit.
  }
}
