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

export function emptyCard(size) {
  return {
    playerName: "",
    named: false,
    chosen: Array(size).fill(false),
    submitted: false,
  };
}

export function loadCard(size) {
  try {
    const raw = localStorage.getItem(CARD_KEY);
    if (!raw) return emptyCard(size);
    const data = JSON.parse(raw);
    const playerName = typeof data.playerName === "string" ? data.playerName : "";
    const chosen =
      Array.isArray(data.chosen) && data.chosen.length === size
        ? data.chosen.map((value) => value === true)
        : Array(size).fill(false);
    return {
      playerName,
      named: Boolean(data.named) && playerName.trim().length > 0,
      chosen,
      submitted: Boolean(data.submitted),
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
