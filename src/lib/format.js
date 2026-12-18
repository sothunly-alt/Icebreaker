export function formatWhen(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Phnom_Penh",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function explainSubmitError(error) {
  const code = error?.code;
  const message = String(error?.message || "");
  if (code === "23505" || /duplicate key/i.test(message)) return "ALREADY";
  if (message === "NOT_CONFIGURED") {
    return "This phone can't reach the host yet. Add the Supabase URL and anon key, then reload.";
  }
  if (
    (typeof navigator !== "undefined" && navigator.onLine === false) ||
    /failed to fetch|networkerror|load failed|network request failed/i.test(message)
  ) {
    return "The wifi dropped. Your card is still on this phone. Tap Submit BINGO again.";
  }
  return "Couldn't send the card. Your answers are still on this phone. Tap Submit BINGO again.";
}
