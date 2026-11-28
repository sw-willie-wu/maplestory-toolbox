import { describe, it, expect } from 'vitest'
import { clampLevel, parseLevelInput, HexaCore } from '../hexa_core'
import hexaData from '@/assets/data/hexa.json'

describe('clampLevel', () => {
  it.each([
    [NaN, 0],
    [Infinity, 0],
    [-1, 0],
    [0, 0],
    [7.8, 7],
    [30, 30],
    [31, 30]
  ])('%p -> %p', (n, e) => expect(clampLevel(n)).toBe(e))
})

describe('parseLevelInput', () => {
  it.each<[string, number | null]>([
    ['45', 30],
    ['-3', 0],
    ['7.8', 7],
    [' 12 ', 12],
    ['030', 30],
    ['４５', 30],
    ['－３', 0],
    ['abc', null],
    ['', null],
    ['-', null],
    ['7.', null]
  ])('%p -> %p', (s, e) => expect(parseLevelInput(s)).toBe(e))
})

describe('HexaCore', () => {
  const core = new HexaCore(hexaData.skillNeed)

  it('level 0 -> 0', () => expect(core.calculateTotalStack(0)).toBe(0))
  it('level 30 -> 4400', () => expect(core.calculateTotalStack(30)).toBe(4400))
  it.each([
    [NaN, 0],
    [-1, 0],
    [31, 4400]
  ])('dirty level %p does not throw', (lv, e) => expect(core.calculateTotalStack(lv)).toBe(e))
  it('7.8 behaves as 7', () =>
    expect(core.calculateTotalStack(7.8)).toBe(core.calculateTotalStack(7)))
})
