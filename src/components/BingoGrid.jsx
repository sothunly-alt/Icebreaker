export default function BingoGrid({ squares, winning, invalid, locked, onChoose }) {
  return (
    <ol className="grid grid-cols-4 gap-1.5 sm:gap-3">
      {squares.map((square, index) => {
        const onLine = winning?.has(index);
        const bad = invalid?.has(index);
        const missed = square.ok === false || bad;
        const matched = square.ok === true;
        const tone = missed
          ? "border-alert bg-white"
          : matched || onLine
            ? "border-deep bg-foam"
            : "border-deep bg-white";
        const line = missed ? "border-alert" : "border-sky";
        const nameClass = square.name
          ? missed
            ? "font-bold text-alert"
            : "font-bold text-deep"
          : "font-medium text-deep/45";

        const body = (
          <>
            <span className="text-[11px] font-bold leading-none text-sky sm:text-sm">
              {index + 1}
              {onLine ? <span className="sr-only">, on a full line</span> : null}
            </span>
            <p className="mt-1 text-[12px] font-semibold leading-snug text-deep sm:text-[15px]">
              {square.statement}
            </p>
            <span className={`mt-auto border-b-2 pt-2 text-base leading-tight break-words ${line} ${nameClass}`}>
              {square.name || "\u00a0"}
            </span>
          </>
        );

        if (locked) {
          return (
            <li
              key={`${square.statement}-${index}`}
              className={`flex min-w-0 flex-col rounded-xl border-2 p-1.5 sm:rounded-2xl sm:p-3 ${tone}`}
            >
              {body}
            </li>
          );
        }

        return (
          <li key={`${square.statement}-${index}`} className="min-w-0">
            <button
              type="button"
              onClick={() => onChoose?.(index)}
              className={`flex h-full min-h-full w-full flex-col rounded-xl border-2 p-1.5 text-left sm:rounded-2xl sm:p-3 ${tone}`}
            >
              {body}
            </button>
          </li>
        );
      })}
    </ol>
  );
}
