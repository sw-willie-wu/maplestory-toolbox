import hexaData from '@/assets/data/hexa.json'
import { HexaCore, clampLevel, MAX_LEVEL } from './hexa_core'

export type CoreType = 'skill' | 'mastery' | 'enforce' | 'common'
export type TableKey =
  | 'skillNeed'
  | 'masteryNeed'
  | 'enforceNeed'
  | 'commonNeed'
  | 'ascentNeed'
  | 'thirdSkillNeed'
  | 'common3Need'

export const CORE_TYPES: readonly CoreType[] = ['skill', 'mastery', 'enforce', 'common']

// Number of slots drawn on the board per core type (locked ones included).
export const SLOT_COUNT: Readonly<Record<CoreType, number>> = { skill: 6, mastery: 4, enforce: 4, common: 4 }

// Unlocked slots and the cost table each one uses (TMS, 2026-11).
// The single source of truth for locked/unlocked: a slot not listed here is locked.
export const SLOT_TABLE: Readonly<Record<string, TableKey>> = {
  'skill-0': 'skillNeed', // origin skill
  'skill-1': 'ascentNeed', // ascent skill
  'skill-2': 'thirdSkillNeed', // 3rd skill core (KMS numbers; TMS launches 2026-12-02)
  'mastery-0': 'masteryNeed',
  'mastery-1': 'masteryNeed',
  'mastery-2': 'masteryNeed',
  'mastery-3': 'masteryNeed',
  'enforce-0': 'enforceNeed',
  'enforce-1': 'enforceNeed',
  'enforce-2': 'enforceNeed',
  'enforce-3': 'enforceNeed',
  'common-0': 'commonNeed', // Sol Janus
  'common-1': 'commonNeed', // Sol Hecate
  'common-2': 'common3Need' // job-group common (5th job boosts)
}

export const isUnlocked = (key: string): boolean => Object.prototype.hasOwnProperty.call(SLOT_TABLE, key)

const CORES: Readonly<Record<TableKey, HexaCore>> = Object.fromEntries(
  (Object.keys(hexaData) as TableKey[]).map((k) => [k, new HexaCore(hexaData[k])])
) as Record<TableKey, HexaCore>

export type FragmentSummary = {
  byType: Record<CoreType, { current: number; total: number }>
  current: number
  total: number
}

export const summarizeFragments = (levels: Record<string, number>): FragmentSummary => {
  const byType = Object.fromEntries(CORE_TYPES.map((t) => [t, { current: 0, total: 0 }])) as FragmentSummary['byType']
  for (const [key, table] of Object.entries(SLOT_TABLE)) {
    const bucket = byType[key.split('-')[0] as CoreType]
    bucket.current += CORES[table].calculateTotalStack(levels[key] ?? 0)
    bucket.total += CORES[table].calculateTotalStack(MAX_LEVEL)
  }
  const types = Object.values(byType)
  return {
    byType,
    current: types.reduce((a, b) => a + b.current, 0),
    total: types.reduce((a, b) => a + b.total, 0)
  }
}

// localStorage schema. v1 (no marker) let "全部完成" write 30 into locked slots,
// so slots opened in v2 may hold levels the user never set; reset them once.
// When more slots open later: bump SCHEMA_VERSION and list the new slots the same way.
export const SCHEMA_KEY = 'hexa-schema'
export const SCHEMA_VERSION = '2'
export const NEW_SLOTS_V2: readonly string[] = ['skill-1', 'skill-2', 'mastery-2', 'mastery-3', 'common-1', 'common-2']

export type LevelStorage = Pick<Storage, 'getItem' | 'setItem'>

export const migrateStorage = (storage: LevelStorage): void => {
  if (storage.getItem(SCHEMA_KEY) !== null) return
  NEW_SLOTS_V2.forEach((k) => storage.setItem(k, '0'))
  storage.setItem(SCHEMA_KEY, SCHEMA_VERSION)
}

// Reads a slot level; missing -> stored as '0'; dirty values are clamped and written back.
export const loadLevel = (storage: LevelStorage, key: string): number => {
  const raw = storage.getItem(key)
  if (raw === null) {
    storage.setItem(key, '0')
    return 0
  }
  const lv = clampLevel(Number(raw))
  if (String(lv) !== raw) storage.setItem(key, String(lv))
  return lv
}
