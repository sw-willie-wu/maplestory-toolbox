export const MAX_LEVEL = 30

// Non-finite -> 0; otherwise truncate and clamp to 0..MAX_LEVEL.
export const clampLevel = (n: number): number => {
    if (!Number.isFinite(n)) return 0
    return Math.min(MAX_LEVEL, Math.max(0, Math.trunc(n)))
}

const FULLWIDTH_DIGIT = /[０-９]/g
const LEVEL_TEXT = /^-?\d+(\.\d+)?$/

// Parses user-typed level text. Full-width digits / minus (Zhuyin IME) are
// normalized first. Returns null for anything that is not a complete number,
// so partial input like '' / '-' / '7.' leaves the level unchanged.
export const parseLevelInput = (s: string): number | null => {
    const text = s
        .trim()
        .replace(FULLWIDTH_DIGIT, (d) => String.fromCharCode(d.charCodeAt(0) - 0xfee0))
        .replace(/－/g, '-')
    if (!LEVEL_TEXT.test(text)) return null
    return clampLevel(Number(text))
}

export class HexaCore {
    fragmentNeedList: number[]

    constructor(jsonData: Record<string, number>) {
        this.fragmentNeedList = Object.values(jsonData)
    }

    calculateTotalStack = (level: number) => {
        return this.fragmentNeedList.slice(0, clampLevel(level)).reduce((a, b) => a + b, 0)
    }
}
