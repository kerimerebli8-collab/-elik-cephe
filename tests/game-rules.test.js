import test from 'node:test'
import assert from 'node:assert/strict'
import { waveEnemyCount } from '../src/game-rules.js'

test('enemy count increases with each wave and stops at the intended cap', () => {
  assert.equal(waveEnemyCount(1), 4)
  assert.equal(waveEnemyCount(2), 6)
  assert.equal(waveEnemyCount(6), 14)
  assert.equal(waveEnemyCount(20), 14)
})

test('wave numbers must be positive integers', () => {
  assert.throws(() => waveEnemyCount(0), RangeError)
  assert.throws(() => waveEnemyCount(1.5), RangeError)
})
