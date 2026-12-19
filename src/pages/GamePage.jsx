import { useEffect, useState } from "react";
import Branding from "../components/Branding.jsx";
import BingoGrid from "../components/BingoGrid.jsx";
import { FOOTER, INTRO } from "../config/content.js";
import { STATEMENTS } from "../config/statements.js";
import { displayName } from "../lib/bingo.js";
import { explainSubmitError } from "../lib/format.js";
import { getDeviceId, loadCard, saveCard } from "../lib/storage.js";
import { guestDb } from "../lib/supabase.js";

const SIZE = STATEMENTS.length;

export default function GamePage() {
  const [deviceId] = useState(getDeviceId);
  const [card, setCard] = useState(() => loadCard(SIZE));
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    saveCard(card);
  }, [card]);

  function patch(partial) {
    setCard((current) => ({ ...current, ...partial }));
  }

  const chosenCount = card.chosen.filter(Boolean).length;
  const squares = STATEMENTS.map((statement, index) => ({
    statement,
    name: card.chosen[index] ? "Yes" : "",
    ok: card.chosen[index] ? true : null,
  }));

  function start(event) {
    event.preventDefault();
    const name = displayName(card.playerName);
    if (!name) return;
    setError("");
    patch({ playerName: name, named: true });
  }

  function toggle(index) {
    if (card.submitted) return;
    const chosen = card.chosen.slice();
    chosen[index] = !chosen[index];
    patch({ chosen });
    setError("");
  }

  async function submit() {
    if (sending || card.submitted || chosenCount === 0) return;
    setSending(true);
    setError("");
    const playerName = displayName(card.playerName);
    const squaresPayload = STATEMENTS.map((statement, index) => ({
      statement,
      chosen: card.chosen[index] === true,
    }));

    try {
      if (!guestDb) throw new Error("NOT_CONFIGURED");
      const { error: insertError } = await guestDb.from("submissions").insert({
        device_id: deviceId,
        player_name: playerName,
        squares: squaresPayload,
        completed_lines: squaresPayload
          .map((square, index) => (square.chosen ? { index } : null))
          .filter(Boolean),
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

  if (SIZE !== 16) {
    return (
      <main className="mx-auto max-w-xl px-4 py-8">
        <p className="text-lg font-semibold text-deep">
          The card needs exactly 16 statements. Edit src/config/statements.js.
        </p>
      </main>
    );
  }

  if (!card.named) {
    return (
      <main className="mx-auto min-h-svh w-full max-w-[760px] px-3 py-4 sm:px-6 sm:py-8">
        <Branding />
        <form onSubmit={start} className="mt-6">
          <p className="text-base leading-relaxed text-deep sm:text-lg">
            Put your name in, then tap the statements that are true for you.
          </p>
          <label className="mt-5 block" htmlFor="player-name">
            <span className="font-display text-2xl font-bold text-deep">Your name</span>
            <input
              id="player-name"
              value={card.playerName}
              onChange={(event) => patch({ playerName: event.target.value })}
              maxLength={60}
              autoCapitalize="words"
              autoComplete="name"
              enterKeyHint="go"
              className="mt-2 h-14 w-full rounded-2xl border-2 border-deep bg-white px-4 text-lg font-semibold text-deep outline-none placeholder:text-deep/40"
              placeholder="The name on your badge"
            />
          </label>
          <button
            type="submit"
            disabled={!displayName(card.playerName)}
            className="mt-4 h-14 w-full rounded-2xl bg-deep font-display text-xl font-bold text-white disabled:opacity-40"
          >
            Start
          </button>
          <p className="mt-8 text-center">
            <a href="#/host" className="text-sm font-semibold text-sky underline">
              Host
            </a>
          </p>
        </form>
      </main>
    );
  }

  return (
    <main className={`mx-auto min-h-svh w-full max-w-[760px] px-3 py-4 sm:px-6 sm:py-8 ${!card.submitted && chosenCount > 0 ? "pb-28" : "pb-8"}`}>
      <Branding />
      <p className="mt-4 text-base font-semibold text-deep">Card for {card.playerName}</p>

      {card.submitted ? (
        <div className="mt-4 rounded-2xl bg-deep px-4 py-4 text-white">
          <p className="font-display text-3xl font-bold leading-none">Submitted!</p>
          <p className="mt-2 text-lg">Show this screen to the host.</p>
        </div>
      ) : null}

      <div className="mt-4 space-y-3 text-[15px] leading-relaxed text-deep">
        {INTRO.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </div>

      <div className="mt-4">
        <BingoGrid squares={squares} locked={card.submitted} onChoose={toggle} />
      </div>
      <p className="mt-4 text-sm leading-relaxed text-deep">{FOOTER}</p>

      {!card.submitted && chosenCount > 0 ? (
        <div className="fixed inset-x-0 bottom-0 z-10 border-t-2 border-sky bg-white px-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="mx-auto w-full max-w-[760px]">
            {error ? (
              <p role="alert" className="mb-2 text-sm font-semibold leading-snug text-alert">
                {error}
              </p>
            ) : null}
            <button
              type="button"
              onClick={submit}
              disabled={sending}
              className="h-14 w-full rounded-2xl bg-deep font-display text-xl font-bold text-white disabled:opacity-60"
            >
              {sending ? "Sending…" : `Submit ${chosenCount} ${chosenCount === 1 ? "statement" : "statements"}`}
            </button>
          </div>
        </div>
      ) : null}
    </main>
  );
}
