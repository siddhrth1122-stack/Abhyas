import { useEffect, useRef } from "react";

// Push-to-talk button (spec 3.3 S6, design spec screen 09; spec-clarifications.md 15.3 PM-80 to PM-82): the marigold talk button,
// click toggle: the first click starts recording, the second stops it. Space is the same toggle while the
// button is on screen. Shown disabled while the call is not ready for a click (PM-81).
export function PushToTalkButton({
  label,
  disabled,
  recording,
  onToggle,
}: {
  label: string;
  disabled: boolean;
  recording: boolean;
  onToggle: () => void;
}) {
  const latest = useRef({ disabled, onToggle });
  latest.current = { disabled, onToggle };

  // PM-82: Space toggles like a click; it never activates a focused button and ignores auto-repeat and text fields.
  useEffect(() => {
    const isField = (t: EventTarget | null) =>
      t instanceof HTMLElement && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
    const down = (e: KeyboardEvent) => {
      if (e.code !== "Space") return;
      e.preventDefault();
      if (e.repeat || isField(e.target)) return;
      if (!latest.current.disabled) latest.current.onToggle();
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === "Space") e.preventDefault();
    };
    window.addEventListener("keydown", down, true);
    window.addEventListener("keyup", up, true);
    return () => {
      window.removeEventListener("keydown", down, true);
      window.removeEventListener("keyup", up, true);
    };
  }, []);

  return (
    <button
      type="button"
      disabled={disabled}
      data-testid="ptt"
      aria-pressed={recording}
      onClick={() => {
        if (!disabled) onToggle();
      }}
      onContextMenu={(e) => e.preventDefault()}
      className={`flex min-h-16 w-full touch-none select-none items-center justify-center rounded-full px-6 py-3 text-heading font-semibold text-[#15191d] ${
        recording ? "bg-voice ring-4 ring-white/70" : "bg-voice"
      } ${disabled ? "cursor-not-allowed opacity-50" : recording ? "" : "hover:brightness-95"}`}
    >
      {label}
    </button>
  );
}
