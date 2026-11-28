import { describe, it, expect, vi } from 'vitest'
import hexaData from '@/assets/data/hexa.json'
import {
  CORE_TYPES,
  SLOT_COUNT,
  SLOT_TABLE,
  isUnlocked,
  summarizeFragments,
  migrateStorage,
  loadLevel,
  NEW_SLOTS_V2,
  SCHEMA_KEY
} from '../hexa_matrix'

const tables = hexaData as Record<string, Record<string, number>>
const sum = (k: string) => Object.values(tables[k]).reduce((a, b) => a + b, 0)
const mk = (seed: Record<string, string>) => {
  const m = new Map(Object.entries(seed))
  return {
    m,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: vi.fn((k: string, v: string) => {
      m.set(k, v)
    })
  }
}
const all18 = CORE_TYPES.flatMap((t) => Array.from({ length: SLOT_COUNT[t] }, (_, i) => `${t}-${i}`))

describe('cost tables', () => {
  it.each([
    ['ascentNeed', 4500],
    ['thirdSkillNeed', 3442],
    ['common3Need', 4035],
    ['skillNeed', 4400],
    ['masteryNeed', 2252],
    ['enforceNeed', 3383],
    ['commonNeed', 6268]
  ])('%s total %i', (k, e) => {
    expect(Object.keys(tables[k])).toHaveLength(30)
    expect(sum(k)).toBe(e)
  })
})

describe('SLOT_TABLE', () => {
  it('has exactly the 14 unlocked slots', () =>
    expect(Object.keys(SLOT_TABLE).sort()).toEqual([
      'common-0', 'common-1', 'common-2',
      'enforce-0', 'enforce-1', 'enforce-2', 'enforce-3',
      'mastery-0', 'mastery-1', 'mastery-2', 'mastery-3',
      'skill-0', 'skill-1', 'skill-2'
    ]))

  it('new slots map to new tables; locked / prototype keys are locked', () => {
    expect(SLOT_TABLE['skill-1']).toBe('ascentNeed')
    expect(SLOT_TABLE['skill-2']).toBe('thirdSkillNeed')
    expect(SLOT_TABLE['common-2']).toBe('common3Need')
    expect(isUnlocked('skill-3')).toBe(false)
    expect(isUnlocked('toString')).toBe(false)
    expect(isUnlocked('skill-0')).toBe(true)
  })
})

describe('summarizeFragments', () => {
  it('all 30', () => {
    const s = summarizeFragments(Object.fromEntries(all18.map((k) => [k, 30])))
    expect(s.byType.skill).toEqual({ current: 12342, total: 12342 })
    expect(s.byType.mastery).toEqual({ current: 9008, total: 9008 })
    expect(s.byType.enforce).toEqual({ current: 13532, total: 13532 })
    expect(s.byType.common).toEqual({ current: 16571, total: 16571 })
    expect(s.current).toBe(51453)
    expect(s.total).toBe(51453)
  })

  it('all 0', () => {
    const s = summarizeFragments({})
    expect(s.current).toBe(0)
    expect(s.total).toBe(51453)
  })

  it('locked slot ignored', () => expect(summarizeFragments({ 'skill-3': 30 }).current).toBe(0))
})

describe('migrateStorage', () => {
  it('resets the 6 new slots once, leaves the old 8', () => {
    const s = mk({ ...Object.fromEntries(all18.map((k) => [k, '30'])), 'skill-0': '12' })
    migrateStorage(s)
    NEW_SLOTS_V2.forEach((k) => expect(s.m.get(k)).toBe('0'))
    expect(s.m.get('skill-0')).toBe('12')
    expect(s.m.get('mastery-0')).toBe('30')
    expect(s.m.get('common-0')).toBe('30')
    expect(s.m.get(SCHEMA_KEY)).toBe('2')
  })

  it('no-op when schema present', () => {
    const s = mk({ [SCHEMA_KEY]: '2', 'skill-1': '30' })
    migrateStorage(s)
    expect(s.m.get('skill-1')).toBe('30')
    expect(s.setItem).not.toHaveBeenCalled()
  })
})

describe('loadLevel', () => {
  it.each<[string, number, string]>([
    ['abc', 0, '0'],
    ['-5', 0, '0'],
    ['7.8', 7, '7'],
    ['99', 30, '30']
  ])('stored %p -> %p, rewritten to %p', (stored, lv, after) => {
    const s = mk({ k: stored })
    expect(loadLevel(s, 'k')).toBe(lv)
    expect(s.m.get('k')).toBe(after)
  })

  it('missing -> 0, written once', () => {
    const s = mk({})
    expect(loadLevel(s, 'k')).toBe(0)
    expect(s.setItem).toHaveBeenCalledTimes(1)
    expect(s.setItem).toHaveBeenCalledWith('k', '0')
  })

  it('valid value is not rewritten', () => {
    const s = mk({ k: '12' })
    expect(loadLevel(s, 'k')).toBe(12)
    expect(s.setItem).not.toHaveBeenCalled()
  })
})
