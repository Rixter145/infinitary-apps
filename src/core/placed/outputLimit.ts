/**
 * The most output one background command may save on its computer before the
 * app stops it and tells its crewmate (docs/heavy-runs.md, "A command whose
 * output runs away"). A Pi crewmate's command passes its output through the
 * app (`JobManager`), which counts it; a Claude crewmate's writes its own
 * file, whose size `OutputWatch` reads.
 */
export const OUTPUT_LIMIT_BYTES = 20 * 1024 ** 3;

/** An output's size as a crewmate reads it, such as `20 GB`. */
export function outputSizeWords(bytes: number): string {
  const units = ["bytes", "KB", "MB", "GB", "TB"];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${Number(value.toFixed(1))} ${units[unit]}`;
}
