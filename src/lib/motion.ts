export const clamp = (value: number, min = 0, max = 1) => Math.max(min, Math.min(max, value));

export function frameSeconds(now: number, previous: number) {
  return previous ? clamp((now - previous) / 1000, 0.001, 0.034) : 1 / 60;
}
