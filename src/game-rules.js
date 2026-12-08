export function waveEnemyCount(wave) {
  if (!Number.isInteger(wave) || wave < 1) {
    throw new RangeError('Wave must be a positive integer.')
  }
  return Math.min(4 + (wave - 1) * 2, 14)
}
