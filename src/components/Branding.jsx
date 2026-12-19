import { EVENT } from "../config/content.js";

export default function Branding({ compact = false }) {
  if (compact) {
    return (
      <header className="flex items-center justify-between gap-3">
        <div>
          <p className="font-display text-xl font-bold leading-none text-deep">{EVENT.title}</p>
          <p className="mt-1 text-sm font-semibold text-sky">{EVENT.meetup}</p>
        </div>
        <img
          src={`${import.meta.env.BASE_URL}logo.png`}
          alt="True Khmer"
          width="56"
          height="56"
          className="h-12 w-12 shrink-0 object-contain"
        />
      </header>
    );
  }

  return (
    <header className="w-full">
      <div className="flex items-start justify-between gap-3">
        <p className="pt-1 font-display text-[1.35rem] font-bold leading-tight text-sky sm:text-3xl">
          {EVENT.meetup}
        </p>
        <img
          src={`${import.meta.env.BASE_URL}logo.png`}
          alt="True Khmer"
          width="72"
          height="72"
          className="h-14 w-14 shrink-0 object-contain sm:h-[4.5rem] sm:w-[4.5rem]"
        />
      </div>
      <h1 className="mt-2 font-display text-[2.6rem] font-extrabold leading-[0.95] tracking-tight text-deep sm:text-6xl">
        {EVENT.title}
      </h1>
      <p className="mt-2 font-display text-xl font-semibold text-sky sm:text-[1.7rem]">
        {EVENT.subtitle}
      </p>
      <p className="mt-1 text-sm font-medium text-deep sm:text-base">
        {EVENT.when} · {EVENT.where}
      </p>
    </header>
  );
}
