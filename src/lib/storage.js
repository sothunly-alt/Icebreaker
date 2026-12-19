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

function blank(size) {
  return Array(size).fill(null);
}

export function emptyCard(size) {
  return {
    playerName: "",
    named: false,
    joined: false,
    playerId: "",
    answers: blank(size),
    picks: blank(size),
    realBingo: false,
    verdicts: blank(size),
  };
}

function asBool(value) {
  if (value === true || value === false) return value;
  return null;
}

function asPick(value) {
  if (!value || typeof value !== "object") return null;
  if (typeof value.id !== "string" || typeof value.name !== "string") return null;
  if (!value.id || !value.name.trim()) return null;
  return { id: value.id, name: value.name };
}

export function loadCard(size) {
  try {
    const raw = localStorage.getItem(CARD_KEY);
    if (!raw) return emptyCard(size);
    const data = JSON.parse(raw);
    const playerName = typeof data.playerName === "string" ? data.playerName : "";
    const answers =
      Array.isArray(data.answers) && data.answers.length === size
        ? data.answers.map(asBool)
        : blank(size);
    const picks =
      Array.isArray(data.picks) && data.picks.length === size
        ? data.picks.map(asPick)
        : blank(size);
    const verdicts =
      Array.isArray(data.verdicts) && data.verdicts.length === size
        ? data.verdicts.map(asBool)
        : blank(size);
    return {
      playerName,
      named: Boolean(data.named) && playerName.trim().length > 0,
      joined: Boolean(data.joined),
      playerId: typeof data.playerId === "string" ? data.playerId : "",
      answers,
      picks,
      realBingo: Boolean(data.realBingo),
      verdicts,
    };
  } catch {
    return emptyCard(size);
  }
}

export function saveCard(card) {
  try {
    localStorage.setItem(CARD_KEY, JSON.stringify(card));
  } catch {
    // Private mode can block storage. The card still lives in memory this visit.
  }
}
