export default function BingoGrid({ squares, winning, invalid, locked, onChoose }) {
  return (
    <ol className="grid grid-cols-4 gap-1.5 sm:gap-3">
      {squares.map((square, index) => {
        const onLine = winning?.has(index);
        const bad = invalid?.has(index);
        const verdict = square.ok;
        const tone =
          verdict === false || bad
            ? "border-alert bg-white"
            : verdict === true || onLine
              ? "border-deep bg-foam"
              : "border-deep bg-white";
        return (
          <li
            key={`${square.statement}-${index}`}
            className={`flex min-w-0 flex-col rounded-xl border-2 p-1.5 sm:rounded-2xl sm:p-3 ${tone}`}
          >
            <span className="text-[11px] font-bold leading-none text-sky sm:text-sm">
              {index + 1}
              {onLine ? <span className="sr-only">, on a full line</span> : null}
            </span>
            <p className="mt-1 text-[12px] font-semibold leading-snug text-deep sm:text-[15px]">
              {square.statement}
            </p>
            {locked ? (
              <p className="mt-auto border-b-2 border-sky pt-2 text-base font-bold leading-tight text-deep break-words">
                {square.name || "—"}
              </p>
            ) : (
              <button
                type="button"
                onClick={() => onChoose?.(index)}
                className={`mt-auto min-h-11 w-full border-b-2 pt-2 text-left text-base font-bold leading-tight break-words ${
                  bad ? "border-alert text-alert" : "border-sky text-deep"
                }`}
              >
                {square.name || "Choose"}
              </button>
            )}
            {verdict === true ? (
              <span className="mt-1 text-[11px] font-bold text-deep">Match</span>
            ) : null}
            {verdict === false ? (
              <span className="mt-1 text-[11px] font-bold text-alert">Not a match</span>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
