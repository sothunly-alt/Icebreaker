export function normalizeName(value) {
  return String(value ?? "")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

export function displayName(value) {
  return String(value ?? "")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .trim()
    .replace(/\s+/g, " ");
}

export function isFilled(value) {
  return normalizeName(value).length > 0;
}

export function lineCells(line) {
  if (!line || (line.type !== "row" && line.type !== "col")) return [];
  const index = Number(line.index);
  if (!Number.isInteger(index) || index < 0 || index > 3) return [];
  if (line.type === "row") {
    return [0, 1, 2, 3].map((column) => index * 4 + column);
  }
  return [0, 1, 2, 3].map((row) => row * 4 + index);
}

/** A bingo is 4 filled squares across or down. Diagonals do not count. */
export function completedLines(names) {
  const lines = [];
  for (let row = 0; row < 4; row += 1) {
    if ([0, 1, 2, 3].every((column) => isFilled(names[row * 4 + column]))) {
      lines.push({ type: "row", index: row });
    }
  }
  for (let column = 0; column < 4; column += 1) {
    if ([0, 1, 2, 3].every((row) => isFilled(names[row * 4 + column]))) {
      lines.push({ type: "col", index: column });
    }
  }
  return lines;
}

export function evaluateCard(names, playerName) {
  const own = normalizeName(playerName);
  const ownIndexes = [];
  const duplicateIndexes = [];
  const seen = new Map();

  names.forEach((name, index) => {
    const key = normalizeName(name);
    if (!key) return;
    if (own && key === own) ownIndexes.push(index);
    if (seen.has(key)) {
      duplicateIndexes.push(seen.get(key), index);
    } else {
      seen.set(key, index);
    }
  });

  const lines = completedLines(names);
  const duplicates = [...new Set(duplicateIndexes)];
  return {
    lines,
    ownIndexes,
    duplicateIndexes: duplicates,
    canSubmit: lines.length > 0 && ownIndexes.length === 0 && duplicates.length === 0,
  };
}

export function winningIndexSet(lines) {
  const indexes = new Set();
  lines.forEach((line) => lineCells(line).forEach((index) => indexes.add(index)));
  return indexes;
}

export function namesOnLines(names, lines) {
  const seen = new Set();
  const result = [];
  [...winningIndexSet(lines)]
    .sort((a, b) => a - b)
    .forEach((index) => {
      const shown = displayName(names[index]);
      const key = normalizeName(shown);
      if (!key || seen.has(key)) return;
      seen.add(key);
      result.push(shown);
    });
  return result;
}

export function lineLabel(line) {
  const number = Number(line.index) + 1;
  return line.type === "row" ? `Row ${number}` : `Column ${number}`;
}
