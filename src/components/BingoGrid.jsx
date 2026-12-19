import { useRef } from "react";

function SquareButton({ className, onPress, children }) {
  const skipClick = useRef(false);

  return (
    <button
      type="button"
      className={className}
      onTouchEnd={(event) => {
        skipClick.current = true;
        event.preventDefault();
        onPress();
      }}
      onClick={() => {
        if (skipClick.current) {
          skipClick.current = false;
          return;
        }
        onPress();
      }}
    >
      {children}
    </button>
  );
}

export default function BingoGrid({ squares, winning, invalid, locked, onChoose }) {
  return (
    <ol className="grid grid-cols-4 gap-1.5 sm:gap-3">
      {squares.map((square, index) => {
        const onLine = winning?.has(index);
        const bad = invalid?.has(index);
        const on = square.ok === true || onLine;
        const tone = bad
          ? "border-alert bg-white text-deep"
          : on
            ? "border-deep bg-deep text-white"
            : "border-deep bg-white text-deep";

        const body = (
          <>
            <span className={`text-[11px] font-bold leading-none sm:text-sm ${on ? "text-white" : "text-sky"}`}>
              {index + 1}
              {onLine ? <span className="sr-only">, on a full line</span> : null}
            </span>
            <p className="mt-1 text-[12px] font-semibold leading-snug sm:text-[15px]">{square.statement}</p>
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
            <SquareButton
              onPress={() => onChoose?.(index)}
              className={`block w-full cursor-pointer touch-manipulation rounded-xl border-2 p-1.5 text-left select-none sm:rounded-2xl sm:p-3 ${tone}`}
            >
              <span className="pointer-events-none flex min-h-full flex-col">{body}</span>
            </SquareButton>
          </li>
        );
      })}
    </ol>
  );
}
