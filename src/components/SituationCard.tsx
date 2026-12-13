// Situation row (design spec screen 05): a ruled row with the title. The current choice is drawn in the primary colour with a tick.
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
      className={`flex min-h-14 w-full items-center gap-3 border-b border-rule py-3 text-left text-body ${
        selected ? "bg-primary-tint/60 text-primary" : "text-ink hover:bg-primary-tint/50"
      }`}
    >
      <span className="flex-1 font-semibold">{title}</span>
      {selected ? (
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.5">
          <path d="M5 12l5 5L19 7" />
        </svg>
      ) : (
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-ink-3" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M9 6l6 6-6 6" />
        </svg>
      )}
    </button>
  );
}
