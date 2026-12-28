export type ExerciseKind = 'reps' | 'time' | 'distance'

export interface Exercise {
  id: string
  name: string
  description: string
  instructions: string
  unit: string
  kind: ExerciseKind
  lowerIsBetter: boolean
  durationSec?: number
  maxSeconds?: number
  enabled: boolean
  weight: number
}

export interface Thresholds {
  // score (0-100) → value bounds. lowerIsBetter exercises: score => max time / min reps
  excellent: number
  good: number
  moderate: number
}

export const DEFAULT_EXERCISES: Exercise[] = [
  { id: 'sprint20', name: 'Sprint 20 m', description: 'Sprint maximal sur 20 mètres, départ arrêté.', instructions: 'Position de départ derrière la ligne. À GO, sprintez 20 m. Chronomètre au franchissement de la ligne.', unit: 's', kind: 'time', lowerIsBetter: true, durationSec: 20, enabled: true, weight: 15 },
  { id: 'pushups', name: 'Pompes 60 s', description: 'Pompes au sol, répétitions en 60 secondes.', instructions: 'Position pompe au sol. Comptez chaque répétition complète en 60 s. Genoux autorisés.', unit: 'reps', kind: 'reps', lowerIsBetter: false, durationSec: 60, enabled: true, weight: 15 },
  { id: 'squats', name: 'Squats 60 s', description: 'Squats au poids du corps en 60 secondes.', instructions: 'Pieds écartés épaules. Descendez cuisses parallèles si possible. Comptez les répétitions en 60 s.', unit: 'reps', kind: 'reps', lowerIsBetter: false, durationSec: 60, enabled: true, weight: 15 },
  { id: 'plank', name: 'Planche', description: 'Maintien de la position planche, chrono.', instructions: 'Avant-bras au sol, corps aligné. Maintenez le plus longtemps possible (max 120 s).', unit: 's', kind: 'time', lowerIsBetter: false, maxSeconds: 120, enabled: true, weight: 15 },
  { id: 'burpees', name: 'Burpees 60 s', description: 'Burpees complets en 60 secondes.', instructions: 'De la position debout : squat, appui au sol, extension, retour debout. Comptez en 60 s.', unit: 'reps', kind: 'reps', lowerIsBetter: false, durationSec: 60, enabled: true, weight: 15 },
  { id: 'endurance', name: 'Endurance 6 min', description: 'Course ou footing sur 6 minutes, distance maximale.', instructions: 'Choisissez course ou footing. Parcourez la plus grande distance possible en 6 minutes.', unit: 'm', kind: 'distance', lowerIsBetter: false, durationSec: 360, enabled: true, weight: 25 },
]

// Default scoring anchors: value at score 50 / score 90 per exercise.
// time-lowerIsBetter: time (s) at score 50 / 90. reps/distance: value at score 50 / 90.
export const DEFAULT_SCORING: Record<string, { at50: number; at90: number }> = {
  sprint20: { at50: 5.0, at90: 3.8 },
  pushups: { at50: 18, at90: 35 },
  squats: { at50: 25, at90: 45 },
  plank: { at50: 45, at90: 90 },
  burpees: { at50: 8, at90: 18 },
  endurance: { at50: 900, at90: 1400 },
}

export const RPE_SCALE = [
  { v: 1, label: 'Très facile' },
  { v: 2, label: 'Facile' },
  { v: 3, label: 'Modéré' },
  { v: 4, label: 'Un peu dur' },
  { v: 5, label: 'Dur' },
  { v: 6, label: 'Très dur' },
  { v: 7, label: 'Intense' },
  { v: 8, label: 'Très intense' },
  { v: 9, label: 'Extrêmement intense' },
  { v: 10, label: 'Effort maximal' },
]

export const CONDITION_LEVELS = [
  { id: 'excellent', label: 'EXCELLENT', color: '#ccff00' },
  { id: 'good', label: 'BON', color: '#4ade80' },
  { id: 'moderate', label: 'MODÉRÉ', color: '#facc15' },
  { id: 'tired', label: 'FATIGUÉ', color: '#fb923c' },
  { id: 'exhausted', label: 'ÉPUISÉ', color: '#f87171' },
]

export const SAFETY_FLAGS = [
  { id: 'dizziness', label: 'Vertiges' },
  { id: 'breathless', label: 'Essoufflement inhabituel' },
  { id: 'chest', label: 'Gêne thoracique' },
  { id: 'pain', label: 'Douleur' },
  { id: 'other', label: 'Autre' },
]

// Exercise config (enable/disable, weights, anchors, custom exercises) persists in the settings store.
import { getSetting, setSetting } from './db'

export const EXERCISES_KEY = 'exerciseConfig' // { exercises, scoring }

export async function loadExerciseConfig(): Promise<Exercise[]> {
  const cfg = await getSetting<{ exercises: Exercise[]; scoring: Record<string, { at50: number; at90: number }> }>(EXERCISES_KEY)
  if (!cfg) return DEFAULT_EXERCISES
  return cfg.exercises.map(e => ({ ...e }))
}

export async function loadScoring(): Promise<Record<string, { at50: number; at90: number }>> {
  const cfg = await getSetting<{ exercises: Exercise[]; scoring: Record<string, { at50: number; at90: number }> }>(EXERCISES_KEY)
  return cfg?.scoring ?? DEFAULT_SCORING
}

export async function saveExerciseConfig(exercises: Exercise[], scoring: Record<string, { at50: number; at90: number }>) {
  await setSetting(EXERCISES_KEY, { exercises, scoring })
}
