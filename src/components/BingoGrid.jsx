export default function BingoGrid({
  squares,
  winning,
  invalid,
  locked,
  onNameChange,
}) {
  return (
    <ol className="grid grid-cols-4 gap-1.5 sm:gap-3">
      {squares.map((square, index) => {
        const onLine = winning.has(index);
        const bad = invalid.has(index);
        const filled = square.name.trim().length > 0;
        return (
          <li
            key={`${square.statement}-${index}`}
            className={[
              "flex min-w-0 flex-col rounded-xl border-2 p-1.5 sm:rounded-2xl sm:p-3",
              onLine
                ? "border-deep bg-foam"
                : bad
                  ? "border-alert bg-white"
                  : "border-deep bg-white",
            ].join(" ")}
          >
            <span className="text-[11px] font-bold leading-none text-sky sm:text-sm">
              {index + 1}
              {onLine ? <span className="sr-only">, on the winning line</span> : null}
            </span>
            <p className="mt-1 text-[12px] font-semibold leading-snug text-deep sm:text-[15px]">
              {square.statement}
            </p>
            <label className="mt-auto block pt-2">
              <span className="sr-only">
                Square {index + 1}. {square.statement} Name
              </span>
              <input
                id={`square-${index}`}
                value={square.name}
                readOnly={locked}
                maxLength={60}
                placeholder="Name"
                autoCapitalize="words"
                autoCorrect="off"
                autoComplete="off"
                spellCheck={false}
                enterKeyHint={index === squares.length - 1 ? "done" : "next"}
                aria-invalid={bad || undefined}
                onChange={(event) => onNameChange?.(index, event.target.value.replace(/\n/g, " "))}
                onKeyDown={(event) => {
                  if (event.key !== "Enter" || locked) return;
                  event.preventDefault();
                  document.getElementById(`square-${index + 1}`)?.focus();
                }}
                className={[
                  "w-full border-0 border-b-2 bg-transparent px-0 py-1 text-base font-semibold text-deep outline-none placeholder:font-medium placeholder:text-deep/45",
                  bad ? "border-alert" : "border-sky",
                  filled ? "" : "",
                  locked ? "pointer-events-none" : "",
                ].join(" ")}
              />
            </label>
          </li>
        );
      })}
    </ol>
  );
}
