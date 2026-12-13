// Plain bar waveform (design spec section 5, reference map): it marks whose turn it is. `tone` "voice" is the marigold of the
// person who must speak, "guest" is the light grey of the customer. `active` false draws the bars at rest. The loop is 900 ms
// and stops when the user asks for reduced motion (globals.css).
const DELAYS = [0, 120, 240, 60, 180, 300, 90, 210, 30, 150, 270, 330];

export function Waveform({ active, tone = "voice", bars = 12 }: { active: boolean; tone?: "voice" | "guest"; bars?: number }) {
  return (
    <span
      aria-hidden="true"
      data-testid="waveform"
      className={`flex h-8 items-center gap-1 ${tone === "voice" ? "text-voice" : "text-ink-2"}`}
    >
      {Array.from({ length: bars }, (_, i) => (
        <span
          key={i}
          className={active ? "wave-bar" : "inline-block h-2 w-1 rounded-sm bg-current opacity-60"}
          style={active ? { animationDelay: `${DELAYS[i % DELAYS.length]}ms` } : undefined}
        />
      ))}
    </span>
  );
}
