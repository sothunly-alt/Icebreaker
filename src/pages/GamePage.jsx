import { useEffect, useMemo, useState } from "react";
import Branding from "../components/Branding.jsx";
import BingoGrid from "../components/BingoGrid.jsx";
import { FOOTER, INTRO } from "../config/content.js";
import { STATEMENTS } from "../config/statements.js";
import { displayName, evaluateCard, winningIndexSet } from "../lib/bingo.js";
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

  const review = useMemo(
    () => evaluateCard(card.names, card.playerName),
    [card.names, card.playerName],
  );
  const winning = useMemo(() => winningIndexSet(review.lines), [review.lines]);
  const invalid = useMemo(() => {
    const indexes = new Set([...review.ownIndexes, ...review.duplicateIndexes]);
    return indexes;
  }, [review.ownIndexes, review.duplicateIndexes]);

  const squares = STATEMENTS.map((statement, index) => ({
    statement,
    name: card.names[index] ?? "",
  }));

  function patch(partial) {
    setCard((current) => ({ ...current, ...partial }));
  }

  function start(event) {
    event.preventDefault();
    const name = displayName(card.playerName);
    if (!name) return;
    patch({ playerName: name, started: true });
  }

  function setSquareName(index, value) {
    if (card.submitted) return;
    setCard((current) => {
      const names = current.names.slice();
      names[index] = value;
      return { ...current, names };
    });
    setError("");
  }

  async function submit() {
    if (sending || card.submitted) return;
    const fresh = evaluateCard(card.names, card.playerName);
    if (!fresh.canSubmit) {
      setError(
        fresh.ownIndexes.length
          ? "You can't write your own name."
          : "One name per person on your card.",
      );
      return;
    }

    setSending(true);
    setError("");
    const playerName = displayName(card.playerName);
    const payload = {
      device_id: deviceId,
      player_name: playerName,
      squares: card.names.map((name, index) => ({
        statement: STATEMENTS[index],
        name: displayName(name),
        called_up: false,
      })),
      completed_lines: fresh.lines,
      called: false,
    };

    try {
      if (!guestDb) {
        const reason = new Error("NOT_CONFIGURED");
        throw reason;
      }
      const { error: insertError } = await guestDb.from("submissions").insert(payload);
      if (insertError) throw insertError;
      patch({ playerName, submitted: true });
    } catch (submitError) {
      const message = explainSubmitError(submitError);
      if (message === "ALREADY") {
        patch({ playerName, submitted: true });
      } else {
        setError(message);
      }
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

  return (
    <main className="mx-auto min-h-svh w-full max-w-[760px] px-3 py-4 pb-8 sm:px-6 sm:py-8">
      <Branding />

      {!card.started ? (
        <form onSubmit={start} className="mt-6">
          <p className="text-base leading-relaxed text-deep sm:text-lg">
            Write your name, then fill the card. Four squares in a row or column is BINGO.
            Diagonals don't count.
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
          <p className="mt-6 text-sm leading-relaxed text-deep">{FOOTER}</p>
          <p className="mt-8 text-center">
            <a href="#/host" className="text-sm font-semibold text-sky underline">
              Host
            </a>
          </p>
        </form>
      ) : (
        <div className={review.lines.length && !card.submitted ? "pb-28" : ""}>
          <div className="mt-4 flex items-center justify-between gap-3">
            <p className="text-base font-semibold text-deep">
              Card for {displayName(card.playerName)}
            </p>
            {!card.submitted ? (
              <button
                type="button"
                onClick={() => patch({ started: false })}
                className="min-h-11 shrink-0 rounded-xl px-3 text-sm font-semibold text-sky underline"
              >
                Change name
              </button>
            ) : null}
          </div>

          {card.submitted ? (
            <div className="mt-4 rounded-2xl bg-deep px-4 py-4 text-white">
              <p className="font-display text-3xl font-bold leading-none">Submitted!</p>
              <p className="mt-2 text-lg">Show this screen to the host.</p>
            </div>
          ) : null}

          <div className="mt-4 space-y-3 text-[15px] leading-relaxed text-deep sm:text-base">
            {INTRO.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>

          <div className="mt-4">
            <BingoGrid
              squares={squares}
              winning={winning}
              invalid={card.submitted ? new Set() : invalid}
              locked={card.submitted}
              onNameChange={setSquareName}
            />
          </div>

          {!card.submitted && review.lines.length === 0 && (review.ownIndexes.length > 0 || review.duplicateIndexes.length > 0) ? (
            <div role="alert" className="mt-3 text-sm font-semibold leading-relaxed text-alert">
              {review.ownIndexes.length > 0 ? <p>You can't write your own name.</p> : null}
              {review.duplicateIndexes.length > 0 ? <p>One name per person on your card.</p> : null}
            </div>
          ) : null}

          <p className="mt-4 text-sm leading-relaxed text-deep sm:text-base">{FOOTER}</p>

          {!card.submitted && review.lines.length > 0 ? (
            <div className="fixed inset-x-0 bottom-0 z-10 border-t-2 border-sky bg-white px-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <div className="mx-auto w-full max-w-[760px]">
                {review.ownIndexes.length > 0 || review.duplicateIndexes.length > 0 || error ? (
                  <div role="alert" className="mb-2 text-sm font-semibold leading-snug text-alert">
                    {review.ownIndexes.length > 0 ? <p>You can't write your own name.</p> : null}
                    {review.duplicateIndexes.length > 0 ? <p>One name per person on your card.</p> : null}
                    {error ? <p>{error}</p> : null}
                  </div>
                ) : null}
                <button
                  type="button"
                  onClick={submit}
                  disabled={sending || !review.canSubmit}
                  className="h-14 w-full rounded-2xl bg-deep font-display text-xl font-bold text-white disabled:opacity-60"
                >
                  {sending ? "Sending…" : "Submit BINGO"}
                </button>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </main>
  );
}
