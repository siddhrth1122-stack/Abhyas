// One shared microphone stream with a count of holders, so the call recorder and the recorder-based recogniser
// (spec OQ-67) never open two streams: iPhone Safari can mute the first track when a second is requested.
// Call only in the browser.

let stream: MediaStream | null = null;
let pending: Promise<MediaStream> | null = null;
let holders = 0;

// Takes a hold on the stream, opening it if needed. Rejects when the microphone cannot be opened; a rejected call
// holds nothing, so it must not be released.
export async function acquireMic(): Promise<MediaStream> {
  holders++;
  try {
    if (stream && stream.active) return stream;
    pending ??= navigator.mediaDevices.getUserMedia({ audio: true }).then(
      (s) => {
        stream = s;
        pending = null;
        return s;
      },
      (e: unknown) => {
        pending = null;
        throw e;
      },
    );
    return await pending;
  } catch (e) {
    holders = Math.max(0, holders - 1);
    throw e;
  }
}

// Gives up one hold; the tracks stop when the last hold is gone.
export function releaseMic(): void {
  holders = Math.max(0, holders - 1);
  if (holders === 0 && stream) {
    stream.getTracks().forEach((t) => t.stop());
    stream = null;
  }
}

// True when this browser can record audio (MediaRecorder and getUserMedia).
export function canRecordAudio(): boolean {
  return typeof window !== "undefined" && typeof MediaRecorder !== "undefined" && !!navigator.mediaDevices?.getUserMedia;
}
