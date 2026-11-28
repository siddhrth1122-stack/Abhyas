// Push-to-talk button (spec 3.3 S6, design 1.2): BigButton style; the mic is on only while it is held
// (pointer down to pointer up). Shown disabled while the call is not listening (design S6).
export function PushToTalkButton({
  label,
  disabled,
  onDown,
  onUp,
}: {
  label: string;
  disabled: boolean;
  onDown: () => void;
  onUp: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      data-testid="ptt"
      onPointerDown={(e) => {
        if (disabled) return;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        onDown();
      }}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onContextMenu={(e) => e.preventDefault()}
      className={`flex min-h-12 w-full touch-none select-none items-center justify-center rounded-lg bg-slate-900 px-4 py-3 text-base font-semibold text-white ${
        disabled ? "cursor-not-allowed opacity-50" : "hover:bg-slate-800"
      }`}
    >
      {label}
    </button>
  );
}
