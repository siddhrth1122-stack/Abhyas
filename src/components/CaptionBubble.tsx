// Caption bubble (spec 3.1, 3.3 S6, design S6). Guest: left, slate-100, persona name, Roman text; tappable
// only while it is being spoken (cuts the guest). Staff: right, sky-50, `call.you`; interim text slate-400 italic.
export function CaptionBubble({
  speaker,
  label,
  text,
  interim = false,
  speaking = false,
  onTap,
  undoLabel,
  onUndo,
}: {
  speaker: "guest" | "staff";
  label: string;
  text: string;
  interim?: boolean;
  speaking?: boolean; // this guest line is being spoken: pulsing outline, tappable
  onTap?: () => void;
  undoLabel?: string; // shown on the latest final staff bubble while undo is available
  onUndo?: () => void;
}) {
  const guest = speaker === "guest";
  const body = (
    <>
      <span className="text-sm font-semibold text-slate-600">{label}</span>
      <span className={interim ? "italic text-slate-400" : "text-slate-900"}>{text}</span>
    </>
  );
  return (
    <div className={`flex ${guest ? "justify-start" : "justify-end"}`} data-testid={`bubble-${speaker}`}>
      {guest && speaking ? (
        <button
          type="button"
          onClick={onTap}
          data-testid="bubble-speaking"
          className="flex max-w-[85%] animate-pulse flex-col gap-1 rounded-lg bg-slate-100 px-4 py-3 text-left text-base ring-2 ring-teal-700"
        >
          {body}
        </button>
      ) : (
        <div className={`flex max-w-[85%] flex-col gap-1 rounded-2xl px-4 py-3 text-base ${guest ? "border border-slate-200 bg-white" : "bg-teal-50"}`}>
          {body}
          {undoLabel && onUndo ? (
            <button type="button" onClick={onUndo} className="flex min-h-12 items-center self-start text-base text-teal-800 underline">
              {undoLabel}
            </button>
          ) : null}
        </div>
      )}
    </div>
  );
}
