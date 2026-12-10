import "server-only";

// Injectable clock (architecture AD-R2-17). Every time-based rule takes "now" from here and passes it to SQL as a
// parameter, so tests can use a fake clock.

let fake: (() => Date) | null = null;

export function now(): Date {
  return fake ? fake() : new Date();
}

// Tests only. Pass a Date for a fixed time, a function for a moving fake clock, or null to restore the real clock.
export function setClockForTests(clock: Date | (() => Date) | null): void {
  if (clock === null) fake = null;
  else if (clock instanceof Date) {
    const fixed = clock.getTime();
    fake = () => new Date(fixed);
  } else fake = clock;
}
