// Situation card (design 1.2). Selected: 2 px teal-700 border and a check at the right edge.
export function SituationCard({
  title,
  selected,
  onSelect,
}: {
  title: string;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`flex min-h-12 w-full items-center gap-3 rounded-2xl border-2 bg-white px-4 py-3 text-left text-base text-slate-900 shadow-sm ${
        selected ? "border-teal-700 bg-teal-50" : "border-slate-200 hover:border-teal-700"
      }`}
    >
      <span className="flex-1 font-semibold">{title}</span>
      {selected ? (
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6 shrink-0" fill="none" stroke="currentColor" strokeWidth="3">
          <path d="M5 12l5 5L19 7" />
        </svg>
      ) : null}
    </button>
  );
}
