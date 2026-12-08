/**
 * Versioned local save. Everything the player keeps between sessions lives in one JSON record so
 * it is easy to migrate. Corrupt or foreign data falls back to defaults instead of crashing.
 */
export type Locale = 'tr'
export type Quality = 'low' | 'medium' | 'high'
export type AvatarId = 'ember' | 'ghost' | 'vanguard' | 'rift' | 'signal'
export type BadgeId = 'scout' | 'sentinel' | 'foghunter' | 'survivor' | 'elite'

export type ScoreEntry = { name: string; score: number; seconds: number; at: number }
export type GameRecord = { mode: 'onslaught' | 'fogfront' | 'deathmatch'; score: number; durationMs: number; won: boolean; kills: number; at: number }

export type SaveData = {
  version: 1
  /** Kept for save compatibility; the game is Turkish-only. */
  locale: Locale | ''
  fov: number
  musicVolume: number
  sfxVolume: number
  muted: boolean
  sensitivity: number
  invertY: boolean
  quality: Quality
  reducedMotion: boolean
  tutorialDone: boolean
  playerName: string
  avatar: AvatarId
  badge: BadgeId
  leaderboard: ScoreEntry[]
  gamesPlayed: number
  wins: number
  totalKills: number
  bestScore: number
  records: GameRecord[]
}

export const SAVE_KEY = 'ironrift.save'
export const LEADERBOARD_SIZE = 10

export function defaultSave(): SaveData {
  return {
    version: 1,
    locale: '',
    fov: 100,
    musicVolume: 0.6,
    sfxVolume: 0.8,
    muted: false,
    sensitivity: 1,
    invertY: false,
    quality: 'high',
    reducedMotion: false,
    tutorialDone: false,
    playerName: 'OYUNCU',
    avatar: 'ember',
    badge: 'scout',
    leaderboard: [],
    gamesPlayed: 0,
    wins: 0,
    totalKills: 0,
    bestScore: 0,
    records: [],
  }
}

const clamp01 = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : fallback)

/** Parse untrusted stored JSON into a valid SaveData (pure; unit tested). */
export function parseSave(raw: string | null): SaveData {
  const base = defaultSave()
  if (!raw) return base
  let data: Record<string, unknown>
  try {
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return base
    data = parsed as Record<string, unknown>
  } catch {
    return base
  }
  if (data.version !== 1) return base
  const board = Array.isArray(data.leaderboard) ? data.leaderboard : []
  const records = Array.isArray(data.records) ? data.records : []
  return {
    version: 1,
    locale: data.locale === 'tr' ? 'tr' : '',
    fov: typeof data.fov === 'number' && data.fov >= 70 && data.fov <= 120 ? Math.round(data.fov) : base.fov,
    musicVolume: clamp01(data.musicVolume, base.musicVolume),
    sfxVolume: clamp01(data.sfxVolume, base.sfxVolume),
    muted: data.muted === true,
    sensitivity: typeof data.sensitivity === 'number' && data.sensitivity >= 0.2 && data.sensitivity <= 3 ? data.sensitivity : base.sensitivity,
    invertY: data.invertY === true,
    quality: data.quality === 'low' || data.quality === 'medium' || data.quality === 'high' ? data.quality : base.quality,
    reducedMotion: data.reducedMotion === true,
    tutorialDone: data.tutorialDone === true,
    playerName: typeof data.playerName === 'string' && data.playerName.trim() ? data.playerName.trim().slice(0, 16) : base.playerName,
    avatar: data.avatar === 'ghost' || data.avatar === 'vanguard' || data.avatar === 'rift' || data.avatar === 'signal' ? data.avatar : base.avatar,
    badge: data.badge === 'sentinel' || data.badge === 'foghunter' || data.badge === 'survivor' || data.badge === 'elite' ? data.badge : base.badge,
    leaderboard: board
      .filter((e): e is ScoreEntry => !!e && typeof e === 'object' && typeof (e as ScoreEntry).name === 'string' && Number.isFinite((e as ScoreEntry).score))
      .map(e => ({ name: e.name.slice(0, 16), score: Math.max(0, Math.floor(e.score)), seconds: Number.isFinite(e.seconds) ? e.seconds : 0, at: Number.isFinite(e.at) ? e.at : 0 }))
      .slice(0, LEADERBOARD_SIZE),
    gamesPlayed: typeof data.gamesPlayed === 'number' ? Math.max(0, Math.floor(data.gamesPlayed)) : 0,
    wins: typeof data.wins === 'number' ? Math.max(0, Math.floor(data.wins)) : 0,
    totalKills: typeof data.totalKills === 'number' ? Math.max(0, Math.floor(data.totalKills)) : 0,
    bestScore: typeof data.bestScore === 'number' ? Math.max(0, Math.floor(data.bestScore)) : 0,
    records: records.filter((e): e is GameRecord => !!e && typeof e === 'object' && (e as GameRecord).mode !== undefined && Number.isFinite((e as GameRecord).score))
      .map(e => ({ mode: (e.mode === 'fogfront' || e.mode === 'deathmatch' ? e.mode : 'onslaught') as GameRecord['mode'], score: Math.max(0, Math.floor(e.score)), durationMs: Math.max(0, Math.floor(Number(e.durationMs) || 0)), won: e.won === true, kills: Math.max(0, Math.floor(Number(e.kills) || 0)), at: Number.isFinite(e.at) ? e.at : 0 }))
      .slice(0, 50),
  }
}

/** Insert a run into a bounded, deterministically ordered leaderboard (higher score, then faster, then earlier). */
export function insertScore(board: ScoreEntry[], entry: ScoreEntry): { board: ScoreEntry[]; rank: number } {
  const next = [...board, entry].sort((a, b) => b.score - a.score || a.seconds - b.seconds || a.at - b.at).slice(0, LEADERBOARD_SIZE)
  return { board: next, rank: next.indexOf(entry) }
}

export class SaveStore {
  data: SaveData

  constructor(private readonly storage: Pick<Storage, 'getItem' | 'setItem'> | undefined = globalThis.localStorage) {
    let raw: string | null = null
    try {
      raw = this.storage?.getItem(SAVE_KEY) ?? null
    } catch {
      raw = null
    }
    this.data = parseSave(raw)
  }

  update(patch: Partial<SaveData>): void {
    this.data = { ...this.data, ...patch }
    try {
      this.storage?.setItem(SAVE_KEY, JSON.stringify(this.data))
    } catch {
      // Private browsing or quota: the game keeps working with in-memory settings.
    }
  }

  recordGame(record: Omit<GameRecord, 'at'>): void {
    const next: GameRecord = { ...record, at: Date.now() }
    this.update({
      gamesPlayed: this.data.gamesPlayed + 1,
      wins: this.data.wins + (record.won ? 1 : 0),
      totalKills: this.data.totalKills + record.kills,
      bestScore: Math.max(this.data.bestScore, record.score),
      records: [next, ...this.data.records].slice(0, 50),
    })
  }
}
