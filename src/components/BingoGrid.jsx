import { useEffect, useRef } from "react";

function SquareButton({ className, onPress, children }) {
  const ref = useRef(null);
  const onPressRef = useRef(onPress);
  onPressRef.current = onPress;

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;

    let startX = 0;
    let startY = 0;
    let active = false;
    let pressedAt = 0;

    const press = () => {
      pressedAt = Date.now();
      onPressRef.current();
    };

    const onPointerDown = (event) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      active = true;
      startX = event.clientX;
      startY = event.clientY;
      if (el.setPointerCapture) {
        try {
          el.setPointerCapture(event.pointerId);
        } catch {
          // Some mobile browsers reject capture. The pointerup listener still runs.
        }
      }
    };

    const onPointerUp = (event) => {
      if (!active) return;
      active = false;
      const moved =
        Math.abs(event.clientX - startX) > 18 || Math.abs(event.clientY - startY) > 18;
      if (!moved) press();
    };

    const onPointerCancel = () => {
      active = false;
    };

    const onClick = (event) => {
      if (Date.now() - pressedAt < 700) {
        event.preventDefault();
        return;
      }
      press();
    };

    el.addEventListener("pointerdown", onPointerDown);
    el.addEventListener("pointerup", onPointerUp);
    el.addEventListener("pointercancel", onPointerCancel);
    el.addEventListener("click", onClick);

    return () => {
      el.removeEventListener("pointerdown", onPointerDown);
      el.removeEventListener("pointerup", onPointerUp);
      el.removeEventListener("pointercancel", onPointerCancel);
      el.removeEventListener("click", onClick);
    };
  }, []);

  return (
    <div
      ref={ref}
      role="button"
      tabIndex={0}
      className={className}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onPressRef.current();
        }
      }}
    >
      {children}
    </div>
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
              {body}
            </SquareButton>
          </li>
        );
      })}
    </ol>
  );
}
