// Caption bubble (spec 3.1, 3.3 S6, design spec screen 09). Guest: left, surface with a rule, persona name, Roman text; tappable
// only while it is being spoken (cuts the guest). Staff: right, primary tint, `call.you`; interim text is italic and quiet.
export function CaptionBubble({
  speaker,
  label,
  text,
  translation,
  interim = false,
  speaking = false,
  onTap,
  undoLabel,
  onUndo,
}: {
  speaker: "guest" | "staff";
  label: string;
  text: string;
  translation?: string; // English translation shown under the line (OQ-71)
  interim?: boolean;
  speaking?: boolean; // this guest line is being spoken: pulsing outline, tappable
  onTap?: () => void;
  undoLabel?: string; // shown on the latest final staff bubble while undo is available
  onUndo?: () => void;
}) {
  const guest = speaker === "guest";
  const body = (
    <>
      <span className="text-caption font-semibold uppercase tracking-wide text-ink-3">{label}</span>
      <span className={interim ? "italic text-ink-3" : "text-ink"}>{text}</span>
      {translation ? (
        <span className="text-ink-2" data-testid="bubble-translation">
          {translation}
        </span>
      ) : null}
    </>
  );
  return (
    <div className={`flex ${guest ? "justify-start" : "justify-end"}`} data-testid={`bubble-${speaker}`}>
      {guest && speaking ? (
        <button
          type="button"
          onClick={onTap}
          data-testid="bubble-speaking"
          className="flex max-w-[85%] animate-pulse flex-col gap-1 rounded-xl bg-surface px-4 py-3 text-left text-body ring-2 ring-voice"
        >
          {body}
        </button>
      ) : (
        <div className={`flex max-w-[85%] flex-col gap-1 rounded-xl px-4 py-3 text-body ${guest ? "border border-rule bg-surface" : "bg-primary-tint"}`}>
          {body}
          {undoLabel && onUndo ? (
            <button type="button" onClick={onUndo} className="flex min-h-12 items-center self-start text-body text-primary underline underline-offset-4">
              {undoLabel}
            </button>
          ) : null}
        </div>
      )}
    </div>
  );
}
