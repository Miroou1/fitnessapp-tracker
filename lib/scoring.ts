import { DEFAULT_SCORING, Exercise } from './exercises'

export type LevelId = 'beginner' | 'intermediate' | 'advanced' | 'athlete' | 'elite'

export const LEVELS: { id: LevelId; label: string; min: number; max: number; color: string }[] = [
  { id: 'beginner', label: 'DÉBUTANT', min: 0, max: 39, color: '#f87171' },
  { id: 'intermediate', label: 'INTERMÉDIAIRE', min: 40, max: 59, color: '#fb923c' },
  { id: 'advanced', label: 'AVANCÉ', min: 60, max: 74, color: '#facc15' },
  { id: 'athlete', label: 'ATHLÈTE', min: 75, max: 89, color: '#4ade80' },
  { id: 'elite', label: 'ÉLITE', min: 90, max: 100, color: '#ccff00' },
]

export function levelFor(score: number) {
  return LEVELS.find(l => score >= l.min && score <= l.max) ?? LEVELS[0]
}

// Linear model: score 50 ↔ at50, score 90 ↔ at90; extrapolate beyond, clamp 0–100.
// For lowerIsBetter (e.g. sprint time), a lower value gives a higher score.
export function scoreForValue(ex: Exercise, value: number, scoring = DEFAULT_SCORING): number {
  const s = scoring[ex.id]
  if (!s) return 0
  const { at50, at90 } = s
  let score: number
  if (ex.lowerIsBetter) {
    score = 50 + ((at50 - value) / (at50 - at90)) * 40
  } else {
    score = 50 + ((value - at50) / (at90 - at50)) * 40
  }
  return clampScore(score)
}

function clampScore(n: number) { return Math.max(0, Math.min(100, Math.round(n * 10) / 10)) }

export interface ResultRow { exerciseId: string; value: number }

export function overallScore(results: ResultRow[], exercises: Exercise[], weights: Record<string, number> = {}, scoring = DEFAULT_SCORING) {
  let sum = 0, wsum = 0, completed = 0
  const per: Record<string, number> = {}
  for (const ex of exercises) {
    if (!ex.enabled) continue
    const r = results.find(r => r.exerciseId === ex.id)
    if (!r) continue
    const sc = scoreForValue(ex, r.value, scoring)
    per[ex.id] = sc
    const w = weights[ex.id] ?? ex.weight
    sum += sc * w
    wsum += w
    completed++
  }
  return { score: wsum ? Math.round(sum / wsum * 10) / 10 : 0, perExercise: per, completed, total: exercises.filter(e => e.enabled).length }
}
