import { useEffect, useMemo, useState } from "react";
import { AFTER, EVENT, RULE } from "../config/content.js";
import { MAX_LINES_PER_PERSON, MINUTES, SHEET_SIZE } from "../config/statements.js";
import { displayName, normalizeName } from "../lib/bingo.js";
import { explainSubmitError } from "../lib/format.js";
import { emptySheet, getDeviceId, loadSheet, resetDeviceId, saveSheet } from "../lib/storage.js";
import { guestDb } from "../lib/supabase.js";

function formatClock(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = String(total % 60).padStart(2, "0");
  return `${minutes}:${seconds}`;
}

function sheetIssues(names, playerName) {
  const own = normalizeName(playerName);
  const counts = new Map();
  const tooMany = new Set();
  const ownLines = [];

  names.forEach((name, index) => {
    const key = normalizeName(name);
    if (!key) return;
    if (own && key === own) ownLines.push(index);
    const next = (counts.get(key) || 0) + 1;
    counts.set(key, next);
    if (next > MAX_LINES_PER_PERSON) tooMany.add(key);
  });

  const filled = names.every((name) => normalizeName(name).length > 0);
  return {
    ownLines,
    tooMany,
    canSubmit: filled && ownLines.length === 0 && tooMany.size === 0,
  };
}

export default function GamePage() {
  const [deviceId, setDeviceId] = useState(getDeviceId);
  const [sheet, setSheet] = useState(() => loadSheet());
  const [now, setNow] = useState(() => Date.now());
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    saveSheet(sheet);
  }, [sheet]);

  useEffect(() => {
    if (!sheet.started || sheet.submitted) return undefined;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [sheet.started, sheet.submitted]);

  function patch(partial) {
    setSheet((current) => ({ ...current, ...partial }));
  }

  const issues = useMemo(
    () => sheetIssues(sheet.names, sheet.playerName),
    [sheet.names, sheet.playerName],
  );
  const remaining = sheet.startedAt ? sheet.startedAt + MINUTES * 60 * 1000 - now : MINUTES * 60 * 1000;

  if (!Array.isArray(sheet.statements) || sheet.statements.length !== SHEET_SIZE) {
    return (
      <main className="min-h-svh bg-deep px-4 py-8 text-white">
        <p className="text-lg font-semibold">Reload the page to draw 8 statements.</p>
      </main>
    );
  }

  function start(event) {
    event.preventDefault();
    const name = displayName(sheet.playerName);
    if (!name) return;
    setError("");
    patch({
      playerName: name,
      started: true,
      startedAt: sheet.startedAt || Date.now(),
    });
  }

  function playAgain() {
    setDeviceId(resetDeviceId());
    setSheet({
      ...emptySheet(),
      playerName: sheet.playerName,
      started: true,
      startedAt: Date.now(),
    });
    setError("");
    setNow(Date.now());
  }

  function setLine(index, value) {
    if (sheet.submitted) return;
    const names = sheet.names.slice();
    names[index] = value.replace(/\n/g, " ");
    patch({ names });
    setError("");
  }

  async function submit() {
    if (sending || sheet.submitted || !issues.canSubmit) return;
    setSending(true);
    setError("");
    const playerName = displayName(sheet.playerName);
    const squares = sheet.statements.map((statement, index) => ({
      statement,
      name: displayName(sheet.names[index]),
    }));

    try {
      if (!guestDb) throw new Error("NOT_CONFIGURED");
      const { error: insertError } = await guestDb.from("submissions").insert({
        device_id: deviceId,
        player_name: playerName,
        squares,
        completed_lines: squares.map((square, index) => ({ index, name: square.name })),
        called: false,
      });
      if (insertError) throw insertError;
      patch({ playerName, submitted: true });
    } catch (submitError) {
      const message = explainSubmitError(submitError);
      if (message === "ALREADY") patch({ playerName, submitted: true });
      else setError(message);
    } finally {
      setSending(false);
    }
  }

  return (
    <main className="min-h-svh bg-deep text-white">
      <div className="mx-auto flex min-h-svh w-full max-w-lg flex-col px-4 py-6 pb-10">
        <div className="flex justify-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-white">
            <img
              src={`${import.meta.env.BASE_URL}logo.png`}
              alt="True Khmer"
              width="48"
              height="48"
              className="h-12 w-12 object-contain"
            />
          </span>
        </div>
        <h1 className="mt-5 text-center font-display text-4xl font-extrabold leading-none tracking-tight sm:text-5xl">
          FIND SOMEONE
          <br />
          WHO…
        </h1>
        <p className="mt-3 text-center text-base font-medium text-white/90">{EVENT.subtitle}</p>

        {!sheet.started ? (
          <form onSubmit={start} className="mt-6 rounded-3xl bg-white px-4 py-5 text-deep">
            <label className="block" htmlFor="player-name">
              <span className="font-display text-xl font-bold">Your name</span>
              <input
                id="player-name"
                value={sheet.playerName}
                onChange={(event) => patch({ playerName: event.target.value })}
                maxLength={60}
                autoCapitalize="words"
                autoComplete="name"
                enterKeyHint="go"
                className="mt-2 h-14 w-full rounded-2xl border-2 border-deep px-4 text-lg font-semibold outline-none"
                placeholder="Write your name"
              />
            </label>
            <p className="mt-4 text-sm leading-relaxed">{RULE}</p>
            <button
              type="submit"
              disabled={!displayName(sheet.playerName)}
              className="mt-4 h-14 w-full rounded-2xl bg-deep font-display text-xl font-bold text-white disabled:opacity-40"
            >
              Start
            </button>
          </form>
        ) : (
          <div className="mt-6 rounded-3xl bg-white px-4 py-5 text-deep">
            {sheet.submitted ? (
              <div className="mb-4 rounded-2xl bg-deep px-4 py-4 text-white">
                <p className="font-display text-3xl font-bold leading-none">Submitted!</p>
                <p className="mt-2 text-lg">Show this screen to the host.</p>
                <button
                  type="button"
                  onClick={playAgain}
                  className="mt-4 h-14 w-full rounded-2xl bg-white font-display text-xl font-bold text-deep"
                >
                  Play again
                </button>
              </div>
            ) : (
              <p className="mb-3 text-center font-display text-2xl font-bold">
                {remaining > 0 ? formatClock(remaining) : "Time’s up — submit your sheet"}
              </p>
            )}

            <p className="font-display text-lg font-bold">
              Your name: <span className="font-semibold">{sheet.playerName}</span>
            </p>

            <ol className="mt-3">
              {sheet.statements.map((statement, index) => {
                const key = normalizeName(sheet.names[index]);
                const bad =
                  !sheet.submitted &&
                  key &&
                  (issues.ownLines.includes(index) || issues.tooMany.has(key));
                return (
                  <li key={statement} className="border-b border-sky/40 py-3">
                    <div className="flex items-start gap-3">
                      <span className="w-5 shrink-0 pt-1 text-sm font-bold text-sky">{index + 1}</span>
                      <div className="min-w-0 flex-1">
                        <p className="text-base font-semibold leading-snug">{statement}</p>
                        <label className="mt-1 block">
                          <span className="sr-only">Name for {statement}</span>
                          <input
                            value={sheet.names[index]}
                            readOnly={sheet.submitted}
                            maxLength={60}
                            placeholder="Name"
                            autoCapitalize="words"
                            autoComplete="off"
                            autoCorrect="off"
                            spellCheck={false}
                            onChange={(event) => setLine(index, event.target.value)}
                            className={`h-11 w-full border-0 border-b-2 bg-transparent px-0 text-lg font-bold outline-none placeholder:font-medium placeholder:text-deep/35 ${
                              bad ? "border-alert text-alert" : "border-dotted border-sky"
                            }`}
                          />
                        </label>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>

            {!sheet.submitted && (issues.ownLines.length > 0 || issues.tooMany.size > 0) ? (
              <div role="alert" className="mt-3 text-sm font-semibold text-alert">
                {issues.ownLines.length > 0 ? <p>You can't write your own name.</p> : null}
                {issues.tooMany.size > 0 ? (
                  <p>One person can fill at most {MAX_LINES_PER_PERSON} lines.</p>
                ) : null}
              </div>
            ) : null}

            {!sheet.submitted ? (
              <button
                type="button"
                onClick={submit}
                disabled={sending || !issues.canSubmit}
                className="mt-5 h-14 w-full rounded-2xl bg-deep font-display text-xl font-bold text-white disabled:opacity-40"
              >
                {sending ? "Sending…" : "Submit your sheet"}
              </button>
            ) : null}
            {error ? (
              <p role="alert" className="mt-3 text-sm font-semibold text-alert">
                {error}
              </p>
            ) : null}
          </div>
        )}

        <p className="mt-6 text-center font-display text-xl font-bold">
          {MINUTES} minutes. Submit your sheet.
        </p>
        <p className="mt-2 text-center text-base text-white/90">{AFTER}</p>
        <p className="mt-6 text-center">
          <a href="#/host" className="text-sm font-semibold text-white/80 underline">
            Host
          </a>
        </p>
      </div>
    </main>
  );
}
