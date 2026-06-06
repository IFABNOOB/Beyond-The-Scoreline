export const MIN_VIDEO_DURATION_MINUTES = 8;
export const MAX_VIDEO_DURATION_MINUTES = 12;
export const DEFAULT_VIDEO_DURATION_MINUTES = 10;

export function clampVideoDuration(value: number) {
  if (!Number.isFinite(value)) {
    return DEFAULT_VIDEO_DURATION_MINUTES;
  }

  return Math.min(
    MAX_VIDEO_DURATION_MINUTES,
    Math.max(MIN_VIDEO_DURATION_MINUTES, value)
  );
}
