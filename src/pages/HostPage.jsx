import { useEffect, useMemo, useRef, useState } from "react";
import Branding from "../components/Branding.jsx";
import BingoGrid from "../components/BingoGrid.jsx";
import {
  lineLabel,
  namesOnLines,
  normalizeName,
  winningIndexSet,
} from "../lib/bingo.js";
import { formatWhen } from "../lib/format.js";
import { openHash } from "../lib/route.js";
import { isConfigured, supabase } from "../lib/supabase.js";

// Supabase still needs an email behind the scenes. The host types a name only.
const HOST_EMAILS = {
  tk1: "tk1@hosts.truekhmer.local",
  tk2: "tk2@hosts.truekhmer.local",
};

function emailForHostName(name) {
  return HOST_EMAILS[name.trim().toLowerCase()] ?? "";
}

function hostLabel(session) {
  const named = session?.user?.user_metadata?.name;
  if (named) return named;
  const local = session?.user?.email?.split("@")[0];
  return local ? local.toUpperCase() : "Host";
}

function sortRows(rows) {
  return [...rows].sort(
    (a, b) =>
      String(a.created_at).localeCompare(String(b.created_at)) ||
      String(a.id).localeCompare(String(b.id)),
  );
}

function applyChange(rows, payload) {
  if (payload.eventType === "DELETE") {
    const id = payload.old?.id;
    return rows.filter((row) => row.id !== id);
  }
  const nextRow = payload.new;
  if (!nextRow?.id) return rows;
  const exists = rows.some((row) => row.id === nextRow.id);
  const next = exists
    ? rows.map((row) => (row.id === nextRow.id ? nextRow : row))
    : [...rows, nextRow];
  return sortRows(next);
}

function linesFor(row) {
  return Array.isArray(row.completed_lines) ? row.completed_lines : [];
}

function realLines(row) {
  return linesFor(row).filter((line) => line?.real === true);
}

function winningNames(row) {
  const names = (row.squares || []).map((square) => square?.name || "");
  return namesOnLines(names, realLines(row));
}

function nameIsCalled(row, name) {
  const key = normalizeName(name);
  const matches = (row.squares || []).filter((square) => normalizeName(square?.name) === key);
  if (matches.some((square) => square?.called_up === true)) return true;
  if (matches.some((square) => square?.called_up === false)) return false;
  return Boolean(row.called);
}

function rollup(row) {
  const names = winningNames(row);
  if (names.length === 0) {
    return { checked: Boolean(row.called), indeterminate: false };
  }
  const flags = names.map((name) => nameIsCalled(row, name));
  const all = flags.every(Boolean);
  const some = flags.some(Boolean);
  return { checked: all, indeterminate: some && !all };
}

function CalledToggle({ checked, indeterminate, onChange, label = "Called up" }) {
  const ref = useRef(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = Boolean(indeterminate) && !checked;
  }, [indeterminate, checked]);

  return (
    <label className="inline-flex min-h-12 shrink-0 items-center gap-2 text-sm font-semibold text-deep">
      <input
        ref={ref}
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-7 w-7 accent-deep"
      />
      {label}
    </label>
  );
}

export default function HostPage({ submissionId }) {
  const [session, setSession] = useState(null);
  const [checking, setChecking] = useState(isConfigured);
  const [hostName, setHostName] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [signingIn, setSigningIn] = useState(false);
  const [rows, setRows] = useState([]);
  const [listError, setListError] = useState("");
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    if (!supabase) return undefined;
    let alive = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!alive) return;
      setSession(data.session ?? null);
      setChecking(false);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      setChecking(false);
    });
    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!supabase || !session) return undefined;
    let alive = true;

    async function load() {
      const { data, error } = await supabase
        .from("submissions")
        .select("*")
        .order("created_at", { ascending: true });
      if (!alive) return;
      if (error) {
        setListError("Couldn't load the cards. Check the wifi and stay logged in.");
        setLoading(false);
        return;
      }
      setRows(sortRows(data ?? []));
      setListError("");
      setLoading(false);
    }

    setLoading(true);
    load();

    const channel = supabase
      .channel("submissions-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "submissions" },
        (payload) => {
          setRows((current) => applyChange(current, payload));
        },
      )
      .subscribe();

    const onVisible = () => {
      if (document.visibilityState === "visible") load();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", onVisible);
      supabase.removeChannel(channel);
    };
  }, [session]);

  async function signIn(event) {
    event.preventDefault();
    if (!supabase) return;
    setSigningIn(true);
    setAuthError("");
    const email = emailForHostName(hostName);
    if (!email) {
      setSigningIn(false);
      setAuthError("That name or password didn't work.");
      return;
    }
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setSigningIn(false);
    if (error) setAuthError("That name or password didn't work.");
  }

  async function signOut() {
    await supabase.auth.signOut();
    setRows([]);
  }

  async function saveCalled(row, squares, called) {
    const previous = row;
    setRows((current) =>
      current.map((item) => (item.id === row.id ? { ...item, squares, called } : item)),
    );
    setActionError("");
    const { data, error } = await supabase
      .from("submissions")
      .update({ squares, called })
      .eq("id", row.id)
      .select()
      .single();
    if (error) {
      setRows((current) => current.map((item) => (item.id === row.id ? previous : item)));
      setActionError("Couldn't save that checkbox. Check the wifi and try again.");
      return;
    }
    setRows((current) => sortRows(current.map((item) => (item.id === data.id ? data : item))));
  }

  function toggleAll(row, called) {
    const winning = winningIndexSet(linesFor(row));
    const squares = (row.squares || []).map((square, index) =>
      winning.has(index) ? { ...square, called_up: called } : square,
    );
    saveCalled(row, squares, called);
  }

  function toggleName(row, name, called) {
    const key = normalizeName(name);
    const squares = (row.squares || []).map((square) =>
      normalizeName(square?.name) === key ? { ...square, called_up: called } : square,
    );
    const nextRow = { ...row, squares };
    const allCalled = winningNames(nextRow).every((person) => nameIsCalled(nextRow, person));
    saveCalled(row, squares, allCalled);
  }

  const selected = useMemo(
    () => rows.find((row) => row.id === submissionId) ?? null,
    [rows, submissionId],
  );
  const selectedIds = useMemo(() => {
    return new Set(
      rows
        .filter((row) => row.real_bingo)
        .slice()
        .sort((a, b) =>
          String(a.real_at || a.created_at).localeCompare(String(b.real_at || b.created_at)),
        )
        .slice(0, 2)
        .map((row) => row.id),
    );
  }, [rows]);

  return (
    <main className="mx-auto min-h-svh w-full max-w-3xl px-4 py-4 sm:px-6 sm:py-8">
      <Branding />

      {!isConfigured ? (
        <p className="mt-6 text-lg font-semibold leading-relaxed text-deep" role="alert">
          Add the Supabase URL and anon key to <code>.env.local</code>, then restart the app.
          The host password is created in Supabase, not in this page.
        </p>
      ) : checking ? (
        <p className="mt-6 text-lg text-deep">Checking the host login…</p>
      ) : !session ? (
        <form onSubmit={signIn} className="mt-6 rounded-3xl border-2 border-deep p-4 sm:p-6">
          <h2 className="font-display text-3xl font-bold text-deep">Host login</h2>
          <label className="mt-4 block text-sm font-semibold" htmlFor="host-name">
            Name
            <input
              id="host-name"
              type="text"
              autoComplete="username"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              value={hostName}
              onChange={(event) => setHostName(event.target.value)}
              required
              placeholder="TK1"
              className="mt-1 h-14 w-full rounded-2xl border-2 border-deep px-4 text-lg font-medium outline-none placeholder:text-deep/40"
            />
          </label>
          <label className="mt-4 block text-sm font-semibold" htmlFor="host-password">
            Password
            <input
              id="host-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              className="mt-1 h-14 w-full rounded-2xl border-2 border-deep px-4 text-lg font-medium outline-none"
            />
          </label>
          {authError ? (
            <p role="alert" className="mt-3 font-semibold text-alert">
              {authError}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={signingIn}
            className="mt-5 h-14 w-full rounded-2xl bg-deep text-xl font-bold text-white disabled:opacity-60"
          >
            {signingIn ? "Checking…" : "Log in"}
          </button>
        </form>
      ) : submissionId ? (
        <CardDetail
          row={selected}
          loading={loading}
          actionError={actionError}
          onToggleName={toggleName}
          onBack={() => openHash("#/host")}
        />
      ) : (
        <CardList
          rows={rows}
          selectedIds={selectedIds}
          hostName={hostLabel(session)}
          loading={loading}
          listError={listError}
          actionError={actionError}
          onToggle={toggleAll}
          onOpen={(id) => openHash(`#/host/${encodeURIComponent(id)}`)}
          onSignOut={signOut}
        />
      )}
    </main>
  );
}

function CardList({
  rows,
  selectedIds,
  hostName,
  loading,
  listError,
  actionError,
  onToggle,
  onOpen,
  onSignOut,
}) {
  return (
    <section className="mt-6">
      <div className="flex items-end justify-between gap-3">
        <h2 className="font-display text-3xl font-bold text-deep" aria-live="polite">
          {rows.length} submitted
        </h2>
        <button
          type="button"
          onClick={onSignOut}
          className="min-h-12 rounded-xl px-3 text-sm font-semibold text-sky underline"
        >
          Sign out
        </button>
      </div>
      <p className="mt-1 text-sm text-deep">
        Signed in as {hostName}. {rows.filter((row) => row.real_bingo).length} real. The first two
        real bingos are selected.
      </p>
      {listError ? (
        <p role="alert" className="mt-3 font-semibold text-alert">
          {listError}
        </p>
      ) : null}
      {actionError ? (
        <p role="alert" className="mt-3 font-semibold text-alert">
          {actionError}
        </p>
      ) : null}
      {loading && rows.length === 0 ? <p className="mt-6 text-lg">Loading cards…</p> : null}
      {!loading && rows.length === 0 ? (
        <p className="mt-6 text-lg leading-relaxed">
          No cards yet. They show up here as soon as someone submits.
        </p>
      ) : null}
      <ul className="mt-4 flex flex-col gap-3">
        {rows.map((row) => {
          const state = rollup(row);
          return (
            <li key={row.id} className="rounded-2xl border-2 border-deep bg-white p-3 sm:p-4">
              <div className="flex items-start justify-between gap-3">
                <button
                  type="button"
                  onClick={() => onOpen(row.id)}
                  className="min-h-12 min-w-0 flex-1 rounded-xl text-left"
                >
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-2xl font-bold leading-tight text-deep">
                      {row.player_name}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-bold uppercase tracking-wide ${
                        row.real_bingo ? "bg-foam text-deep" : "text-alert"
                      }`}
                    >
                      {row.real_bingo ? "Real bingo" : "Not a match"}
                    </span>
                    {selectedIds.has(row.id) ? (
                      <span className="rounded-full bg-deep px-2 py-0.5 text-xs font-bold uppercase tracking-wide text-white">
                        Selected
                      </span>
                    ) : null}
                  </span>
                  <span className="mt-1 block text-sm font-medium text-deep">
                    {formatWhen(row.created_at)}
                  </span>
                </button>
                <CalledToggle
                  checked={state.checked}
                  indeterminate={state.indeterminate}
                  onChange={(called) => onToggle(row, called)}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function CardDetail({ row, loading, actionError, onToggleName, onBack }) {
  if (!row) {
    return (
      <section className="mt-6">
        <button
          type="button"
          onClick={onBack}
          className="min-h-12 text-base font-semibold text-sky underline"
        >
          All cards
        </button>
        <p className="mt-4 text-lg">{loading ? "Loading that card…" : "That card isn't here."}</p>
      </section>
    );
  }

  const lines = realLines(row);
  const names = (row.squares || []).map((square) => square?.name || "");
  const people = namesOnLines(names, lines);
  const winning = winningIndexSet(lines);
  const squares = (row.squares || []).map((square) => ({
    statement: square?.statement || "",
    name: square?.name || "",
    ok: !square?.name ? null : square.ok === true ? true : square.ok === false ? false : null,
  }));

  return (
    <section className="mt-6">
      <button
        type="button"
        onClick={onBack}
        className="min-h-12 text-base font-semibold text-sky underline"
      >
        All cards
      </button>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-4xl font-bold leading-none text-deep">
            {row.player_name}
          </h2>
          <p className="mt-2 text-base font-medium">{formatWhen(row.created_at)}</p>
          <p className={`mt-1 text-sm font-bold ${row.real_bingo ? "text-deep" : "text-alert"}`}>
            {row.real_bingo ? "Real bingo" : "Not a real bingo"}
          </p>
          {lines.length > 0 ? (
            <p className="mt-1 text-sm font-semibold text-sky">
              {lines.map(lineLabel).join(" · ")}
            </p>
          ) : null}
        </div>
      </div>

      {actionError ? (
        <p role="alert" className="mt-3 font-semibold text-alert">
          {actionError}
        </p>
      ) : null}

      <h3 className="mt-6 font-display text-xl font-bold text-deep">
        {people.length ? "Call these people up" : "No real line to call up"}
      </h3>
      <ul className="mt-3 flex flex-col gap-2">
        {people.map((name) => (
          <li
            key={name}
            className="flex items-center justify-between gap-3 rounded-2xl border-2 border-deep bg-foam px-4 py-3"
          >
            <p className="font-display text-3xl font-bold leading-tight text-deep sm:text-4xl">
              {name}
            </p>
            <CalledToggle
              checked={nameIsCalled(row, name)}
              onChange={(called) => onToggleName(row, name, called)}
            />
          </li>
        ))}
      </ul>

      <div className="mt-5">
        <BingoGrid squares={squares} winning={winning} locked />
      </div>
    </section>
  );
}
