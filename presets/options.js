/** A misspelled option would leave a rule off in silence. */
export function rejectUnknown(preset, unknown) {
  const names = Object.keys(unknown)
  if (names.length) throw new Error(`Unknown option of ${preset}(): ${names.join(', ')}.`)
}
