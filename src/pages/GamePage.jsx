import { useEffect, useMemo, useState } from "react";
import Branding from "../components/Branding.jsx";
import BingoGrid from "../components/BingoGrid.jsx";
import { FOOTER, INTRO } from "../config/content.js";
import { STATEMENTS } from "../config/statements.js";
import { displayName, evaluateCard, winningIndexSet } from "../lib/bingo.js";
import { explainSubmitError } from "../lib/format.js";
import { joinGame, loadParticipants, submitBingo } from "../lib/game.js";
import { getDeviceId, loadCard, saveCard } from "../lib/storage.js";
import { guestDb } from "../lib/supabase.js";

const SIZE = STATEMENTS.length;

export default function GamePage() {
  const [deviceId] = useState(getDeviceId);
  const [card, setCard] = useState(() => loadCard(SIZE));
  const [people, setPeople] = useState([]);
  const [peopleError, setPeopleError] = useState("");
  const [joining, setJoining] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [choosing, setChoosing] = useState(null);
  const [search, setSearch] = useState("");

  useEffect(() => {
    saveCard(card);
  }, [card]);

  useEffect(() => {
    if (!card.joined || !guestDb) return undefined;
    let alive = true;

    async function load() {
      try {
        const rows = await loadParticipants();
        if (!alive) return;
        setPeople(rows);
        setPeopleError("");
      } catch (loadError) {
        if (!alive) return;
        setPeopleError(explainSubmitError(loadError));
      }
    }

    load();
    const channel = guestDb
      .channel("players-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "players" }, () => {
        load();
      })
      .subscribe();

    return () => {
      alive = false;
      guestDb.removeChannel(channel);
    };
  }, [card.joined]);

  function patch(partial) {
    setCard((current) => ({ ...current, ...partial }));
  }

  const questionIndex = card.answers.findIndex((answer) => answer === null);
  const question = questionIndex === -1 ? SIZE - 1 : questionIndex;
  const names = card.picks.map((pick) => pick?.name || "");
  const review = useMemo(
    () => evaluateCard(names, card.playerName),
    [names, card.playerName],
  );
  const winning = useMemo(() => winningIndexSet(review.lines), [review.lines]);
  const invalid = useMemo(
    () => new Set([...review.ownIndexes, ...review.duplicateIndexes]),
    [review.ownIndexes, review.duplicateIndexes],
  );
  const checked = card.verdicts.some((verdict) => verdict !== null);

  const squares = STATEMENTS.map((statement, index) => ({
    statement,
    name: card.picks[index]?.name || "",
    ok: card.verdicts[index],
  }));

  function start(event) {
    event.preventDefault();
    const name = displayName(card.playerName);
    if (!name) return;
    setError("");
    patch({ playerName: name, named: true });
  }

  function setAnswer(yes) {
    if (joining || card.joined) return;
    const answers = card.answers.slice();
    answers[question] = yes;
    const finished = answers.every((answer) => answer !== null);
    patch({ answers });
    if (finished) join(answers);
  }

  function backQuestion() {
    if (joining) return;
    const previous = Math.max(0, question - (card.answers[question] === null ? 1 : 0));
    const answers = card.answers.slice();
    answers[previous] = null;
    patch({ answers });
    setError("");
  }

  async function join(answers) {
    setJoining(true);
    setError("");
    try {
      const result = await joinGame(deviceId, card.playerName, answers);
      patch({
        joined: true,
        playerId: result?.id || "",
        playerName: result?.player_name || card.playerName,
      });
    } catch (joinError) {
      setError(explainSubmitError(joinError));
    } finally {
      setJoining(false);
    }
  }

  function choose(person) {
    if (card.realBingo || choosing === null) return;
    const picks = card.picks.slice();
    picks[choosing] = person ? { id: person.id, name: person.player_name } : null;
    patch({ picks, verdicts: Array(SIZE).fill(null) });
    setChoosing(null);
    setSearch("");
    setError("");
  }

  async function submit() {
    if (sending || card.realBingo) return;
    const fresh = evaluateCard(
      card.picks.map((pick) => pick?.name || ""),
      card.playerName,
    );
    if (!fresh.canSubmit) {
      setError(
        fresh.ownIndexes.length ? "You can't choose yourself." : "One person per square.",
      );
      return;
    }

    setSending(true);
    setError("");
    try {
      const result = await submitBingo(
        deviceId,
        STATEMENTS.map((statement, index) => ({
          statement,
          player_id: card.picks[index]?.id || null,
        })),
      );
      const verdicts = (result?.squares || []).map((square) =>
        square?.name ? square.ok === true : null,
      );
      patch({
        realBingo: Boolean(result?.real_bingo),
        verdicts: verdicts.length === SIZE ? verdicts : card.verdicts,
      });
    } catch (submitError) {
      setError(explainSubmitError(submitError));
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
            Put your name in. Then say yes or no to each statement. After that you join the
            card and choose people from the room.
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
            Join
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

  if (!card.joined) {
    const progress = Math.round((card.answers.filter((answer) => answer !== null).length / SIZE) * 100);
    return (
      <main className="mx-auto flex min-h-svh w-full max-w-[760px] flex-col px-4 py-4 sm:px-6 sm:py-8">
        <Branding compact />
        <p className="mt-6 text-sm font-bold text-sky">
          Statement {question + 1} of {SIZE}
        </p>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-foam" aria-hidden="true">
          <div className="h-full bg-sky" style={{ width: `${progress}%` }} />
        </div>
        <h2 className="mt-6 font-display text-3xl font-bold leading-tight text-deep sm:text-5xl">
          {STATEMENTS[question]}
        </h2>
        <p className="mt-3 text-lg text-deep">Is this true for you?</p>
        <div className="mt-6 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setAnswer(false)}
            disabled={joining}
            className="h-16 rounded-2xl border-2 border-deep bg-white text-xl font-bold text-deep disabled:opacity-50"
          >
            No
          </button>
          <button
            type="button"
            onClick={() => setAnswer(true)}
            disabled={joining}
            className="h-16 rounded-2xl bg-deep text-xl font-bold text-white disabled:opacity-50"
          >
            Yes
          </button>
        </div>
        {error ? (
          <div role="alert" className="mt-4">
            <p className="font-semibold text-alert">{error}</p>
            {card.answers.every((answer) => answer !== null) ? (
              <button
                type="button"
                onClick={() => join(card.answers)}
                disabled={joining}
                className="mt-3 h-14 w-full rounded-2xl bg-deep font-display text-xl font-bold text-white disabled:opacity-60"
              >
                {joining ? "Joining…" : "Try again"}
              </button>
            ) : null}
          </div>
        ) : joining ? (
          <p className="mt-4 text-lg font-semibold text-deep">Joining the game…</p>
        ) : null}
        <div className="mt-auto flex items-center justify-between pt-8">
          <button
            type="button"
            onClick={backQuestion}
            disabled={joining || (question === 0 && card.answers[0] === null)}
            className="min-h-12 text-base font-semibold text-sky underline disabled:opacity-40"
          >
            Back
          </button>
          <button
            type="button"
            onClick={() => patch({ named: false })}
            disabled={joining}
            className="min-h-12 text-base font-semibold text-sky underline"
          >
            Change name
          </button>
        </div>
      </main>
    );
  }

  const taken = new Set(
    card.picks
      .map((pick, index) => (index === choosing ? null : pick?.id))
      .filter(Boolean),
  );
  const choices = people.filter((person) => {
    if (person.id === card.playerId) return false;
    if (taken.has(person.id)) return false;
    if (!search.trim()) return true;
    return person.player_name.toLowerCase().includes(search.trim().toLowerCase());
  });

  return (
    <main className={`mx-auto min-h-svh w-full max-w-[760px] px-3 py-4 sm:px-6 sm:py-8 ${review.lines.length && !card.realBingo ? "pb-28" : "pb-8"}`}>
      <Branding />
      <div className="mt-4 flex items-center justify-between gap-3">
        <p className="text-base font-semibold text-deep">Card for {card.playerName}</p>
        <p className="text-sm font-semibold text-sky">{people.length} joined</p>
      </div>

      {card.realBingo ? (
        <div className="mt-4 rounded-2xl bg-deep px-4 py-4 text-white">
          <p className="font-display text-3xl font-bold leading-none">Real BINGO!</p>
          <p className="mt-2 text-lg">Show this screen to the host.</p>
        </div>
      ) : null}
      {!card.realBingo && checked ? (
        <div className="mt-4 rounded-2xl border-2 border-alert bg-white px-4 py-4 text-deep">
          <p className="font-display text-3xl font-bold leading-none text-alert">Not a real bingo</p>
          <p className="mt-2 text-base">
            The squares marked “Not a match” are people who said no. Choose someone else and submit again.
          </p>
        </div>
      ) : null}

      <div className="mt-4 space-y-3 text-[15px] leading-relaxed text-deep">
        {INTRO.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </div>
      {peopleError ? (
        <p role="alert" className="mt-3 font-semibold text-alert">
          {peopleError}
        </p>
      ) : null}

      <div className="mt-4">
        <BingoGrid
          squares={squares}
          winning={winning}
          invalid={card.realBingo ? new Set() : invalid}
          locked={card.realBingo}
          onChoose={setChoosing}
        />
      </div>
      <p className="mt-4 text-sm leading-relaxed text-deep">{FOOTER}</p>

      {!card.realBingo && review.lines.length > 0 ? (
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
              disabled={sending || !review.canSubmit}
              className="h-14 w-full rounded-2xl bg-deep font-display text-xl font-bold text-white disabled:opacity-60"
            >
              {sending ? "Checking…" : "Submit BINGO"}
            </button>
          </div>
        </div>
      ) : null}

      {choosing !== null ? (
        <div className="fixed inset-0 z-20 flex flex-col justify-end bg-deep/30">
          <button
            type="button"
            aria-label="Close"
            className="min-h-0 flex-1"
            onClick={() => {
              setChoosing(null);
              setSearch("");
            }}
          />
          <div className="mx-auto flex max-h-[58vh] w-full max-w-[760px] flex-col rounded-t-3xl border-t-2 border-deep bg-white px-4 py-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-sky">Square {choosing + 1}</p>
                <h2 className="mt-1 font-display text-xl font-bold leading-tight text-deep">
                  {STATEMENTS[choosing]}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setChoosing(null);
                  setSearch("");
                }}
                className="min-h-12 shrink-0 rounded-xl px-3 text-base font-semibold text-sky underline"
              >
                Close
              </button>
            </div>
            <label className="mt-3 block text-sm font-semibold" htmlFor="name-search">
              Choose a person
              <input
                id="name-search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search"
                className="mt-1 h-12 w-full rounded-2xl border-2 border-deep px-4 text-lg outline-none"
              />
            </label>
            <ul className="mt-2 flex-1 overflow-y-auto">
              {choices.length === 0 ? (
                <li className="py-4 text-base text-deep">
                  {people.length < 2
                    ? "No one else has finished the yes or no questions yet."
                    : "No names match."}
                </li>
              ) : (
                choices.map((person) => (
                  <li key={person.id} className="border-b border-sky/40">
                    <button
                      type="button"
                      onClick={() => choose(person)}
                      className="min-h-12 w-full py-2 text-left font-display text-2xl font-bold text-deep"
                    >
                      {person.player_name}
                    </button>
                  </li>
                ))
              )}
            </ul>
            {card.picks[choosing] ? (
              <button
                type="button"
                onClick={() => choose(null)}
                className="mt-3 h-12 w-full rounded-2xl border-2 border-deep font-semibold text-deep"
              >
                Clear this square
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </main>
  );
}
