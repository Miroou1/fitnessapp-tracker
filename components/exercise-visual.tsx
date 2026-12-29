'use client'

import type { CSSProperties } from 'react'
import type { Exercise } from '@/lib/exercises'

type Props = { exercise: Exercise; compact?: boolean }

const IMAGES: Record<string, string> = {
  sprint20: 'url(/exercises/sprint.jpg)',
  pushups: 'url(/exercises/pushups.jpg)',
  squats: 'url(/exercises/squats.jpg)',
  plank: 'url(/exercises/plank.jpg)',
  burpees: 'url(/exercises/burpees.jpg)',
  endurance: 'url(/exercises/endurance.jpg)',
}

const ACCENTS: Record<string, string> = {
  sprint20: '#65f4ff', pushups: '#d5ff3f', squats: '#ff9f43', plank: '#d5ff3f', burpees: '#ff5c7a', endurance: '#65f4ff',
}

export function ExerciseVisual({ exercise, compact = false }: Props) {
  return (
    <div className={`exercise-visual ${compact ? 'exercise-visual--compact' : ''}`} style={{ '--exercise-accent': ACCENTS[exercise.id] ?? '#d5ff3f', '--exercise-image': IMAGES[exercise.id] ?? IMAGES.squats } as CSSProperties} aria-label={`${exercise.name}, image d'exercice`} role="img">
      <div className="exercise-visual__image" />
      <div className="exercise-visual__wash" />
      <span className="exercise-visual__label">{exercise.name}</span>
      <span className="exercise-visual__unit">{exercise.unit}</span>
    </div>
  )
}
