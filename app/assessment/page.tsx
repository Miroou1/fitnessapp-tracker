'use client'

import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { getSessions, getParticipants, getSessionResults, getSetting, setSetting, deleteSetting, addResult } from '@/lib/db'
import { loadExerciseConfig, loadScoring, RPE_SCALE, CONDITION_LEVELS, SAFETY_FLAGS } from '@/lib/exercises'
import type { Exercise } from '@/lib/exercises'
import { ExerciseVisual } from '@/components/exercise-visual'

type S = { id: string; name: string; date: Date; status: string; exercises: string[] }
type P = { id: string; name: string }
type Active = {
  sessionId: string; participantId: string; exerciseId: string;
  step: 'instructions' | 'timer' | 'result' | 'condition' | 'done';
  accumulated: number; startedAt: number | null; // ms; timestamp-based, survives suspension
}

const ACTIVE_KEY = 'activeAssessment'

function fmt(ms: number) {
  const s = Math.floor(ms / 1000)
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

function AssessmentInner() {
  const params = useSearchParams()
  const [sessions, setSessions] = useState<S[]>([])
  const [participants, setParticipants] = useState<P[]>([])
  const [exercises, setExercises] = useState<Exercise[]>([])
  const [sessionId, setSessionId] = useState('')
  const [participantId, setParticipantId] = useState('')
  const [active, setActive] = useState<Active | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const [result, setResult] = useState('') // raw entry
  const [rpe, setRpe] = useState(0)
  const [condition, setCondition] = useState('good')
  const [hr1, setHr1] = useState(''); const [hr2, setHr2] = useState(''); const [notes, setNotes] = useState('')
  const [flags, setFlags] = useState<string[]>([])
  const [cached, setResultValueCache] = useState<{ exerciseId: string; value: number } | null>(null)
  const tick = useRef<ReturnType<typeof setInterval> | null>(null)

  // Load persisted active assessment first (refresh recovery)
  useEffect(() => {
    (async () => {
      setSessions((await getSessions()) as S[])
      setParticipants((await getParticipants()) as P[])
      setExercises(await loadExerciseConfig())
      const saved = await getSetting<Active>(ACTIVE_KEY)
      if (saved) setActive(saved)
    })()
  }, [])

  // URL param picks the session when nothing is active
  useEffect(() => {
    const q = params.get('session')
    if (q && !active) setSessionId(q)
  }, [params, active])

  // Timer tick: recompute from timestamps, never increment per second
  useEffect(() => {
    if (active?.step === 'timer' && active.startedAt) {
      tick.current = setInterval(() => {
        setElapsed(active.accumulated + (Date.now() - active.startedAt!))
      }, 250)
    }
    return () => { if (tick.current) clearInterval(tick.current) }
  }, [active])

  const persist = (a: Active | null) => {
    setActive(a)
    if (a) setSetting(ACTIVE_KEY, a); else deleteSetting(ACTIVE_KEY)
  }

  const session = sessions.find(s => s.id === sessionId)
  const exercise = exercises.find(e => e.id === active?.exerciseId)
  const sessionExercises = useMemo(
    () => (session?.exercises ?? []).map(id => exercises.find(e => e.id === id)).filter(Boolean) as Exercise[],
    [session, exercises]
  )

  function start(a: { sessionId: string; participantId: string; exerciseId: string }) {
    persist({ ...a, step: 'instructions', accumulated: 0, startedAt: null })
    setElapsed(0)
  }

  function beep() {
    if (!JSON.parse(localStorage.getItem('fitrank-prefs') ?? '{}').sound) return
    try {
      const ctx = new AudioContext()
      const o = ctx.createOscillator(); const g = ctx.createGain()
      o.frequency.value = 880; g.gain.value = 0.2
      o.connect(g); g.connect(ctx.destination)
      o.start(); o.stop(ctx.currentTime + 0.25)
      setTimeout(() => ctx.close(), 500)
    } catch { /* audio indisponible */ }
  }

  function beginTimer() {
    beep()
    persist({ ...active!, step: 'timer', startedAt: Date.now() })
  }
  function pauseTimer() {
    const acc = active!.accumulated + (Date.now() - active!.startedAt!)
    persist({ ...active!, accumulated: acc, startedAt: null }); setElapsed(acc)
  }
  function resumeTimer() { persist({ ...active!, startedAt: Date.now() }) }
  function resetTimer() { persist({ ...active!, accumulated: 0, startedAt: null }); setElapsed(0) }
  function stopTimer() {
    const acc = active!.accumulated + (active!.startedAt ? Date.now() - active!.startedAt : 0)
    persist({ ...active!, accumulated: acc, startedAt: null, step: 'result' })
    setElapsed(acc)
    const ex = exercises.find(e => e.id === active!.exerciseId)!
    const auto = ex.id === 'plank' ? Math.round(acc / 1000) : ''
    setResult(auto === '' ? '' : String(auto))
    if (ex.durationSec && acc >= ex.durationSec * 1000) beep()
  }

  async function saveResult() {
    const ex = exercise!
    const value = parseFloat(result)
    if (isNaN(value) || value < 0) return
    persist({ ...active!, step: 'condition' })
    setResultValueCache({ exerciseId: ex.id, value })
  }

  async function saveCondition() {
    await addResult({
      sessionId: active!.sessionId, participantId: active!.participantId, exerciseId: cached!.exerciseId,
      value: cached!.value, rpe, condition,
      safetyFlags: flags, hr1: hr1 ? Number(hr1) : undefined, hr2: hr2 ? Number(hr2) : undefined, notes: notes || undefined,
    })
    setRpe(0); setCondition('good'); setFlags([]); setHr1(''); setHr2(''); setNotes(''); setResultValueCache(null)
    persist({ ...active!, step: 'done' })
  }

  const remaining = exercise?.durationSec ? Math.max(0, exercise.durationSec * 1000 - elapsed) : null
  const safetyActive = flags.length > 0

  // ---- Entry screen ----
  if (!active) {
    return (
      <div className="p-6 md:p-10 max-w-3xl mx-auto">
        <h1 className="text-3xl font-extrabold tracking-tight mb-1">Séance en direct</h1>
        <p className="text-zinc-500 mb-8">Grandes cibles, saisie minimale — pensé pour le terrain.</p>
        <div className="card mb-6">
          <label className="block text-sm text-zinc-400 mb-2">Session</label>
          <select className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2.5 text-sm mb-4" value={sessionId} onChange={e => setSessionId(e.target.value)}>
            <option value="">— Choisir —</option>
            {sessions.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <label className="block text-sm text-zinc-400 mb-2">Participant</label>
          <select className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2.5 text-sm" value={participantId} onChange={e => setParticipantId(e.target.value)}>
            <option value="">— Choisir —</option>
            {participants.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        {session && participantId && (
          <div className="card">
            <h2 className="font-bold mb-3">{session.name} — exercices</h2>
            <div className="space-y-2">
              {sessionExercises.map(ex => (
                <button key={ex.id} onClick={() => start({ sessionId: session.id, participantId, exerciseId: ex.id })}
                  className="w-full grid grid-cols-[96px_1fr_auto] items-center gap-4 bg-zinc-900/70 border border-zinc-800 rounded-2xl p-2 text-left hover:border-[#ccff00] transition group">
                  <ExerciseVisual exercise={ex} compact />
                  <span><span className="block font-bold group-hover:text-[#ccff00] transition-colors">{ex.name}</span><span className="block text-xs text-zinc-500 mt-1">{ex.description}</span></span>
                  <span className="text-xs text-zinc-500 pr-3">{ex.unit}{ex.durationSec ? ` · ${ex.durationSec}s` : ''}</span>
                </button>
              ))}
            </div>
          </div>
        )}
        {sessions.length === 0 && <p className="text-zinc-500">Créez d'abord une session dans <Link href="/sessions" className="text-[#ccff00] underline">Évaluations</Link>.</p>}
      </div>
    )
  }

  // ---- Instructions ----
  if (active.step === 'instructions' && exercise) {
    return (
      <div className="p-6 md:p-10 max-w-3xl mx-auto">
        <p className="text-zinc-500 mb-1">{sessions.find(s => s.id === active.sessionId)?.name}</p>
        <h1 className="text-3xl font-extrabold tracking-tight mb-6">{exercise.name}</h1>
        <div className="grid md:grid-cols-[.72fr_1.28fr] gap-5 mb-6">
          <ExerciseVisual exercise={exercise} />
          <div className="card flex flex-col justify-center">
            <p className="text-zinc-300 mb-4 text-lg">{exercise.description}</p>
            <p className="text-sm text-zinc-400 leading-relaxed">{exercise.instructions}</p>
            <div className="flex gap-6 mt-6 pt-4 border-t border-zinc-800 text-sm">
              <div><span className="text-zinc-500">Unité :</span> {exercise.unit}</div>
              {exercise.durationSec && <div><span className="text-zinc-500">Durée :</span> {exercise.durationSec} s</div>}
              {exercise.maxSeconds && <div><span className="text-zinc-500">Plafond :</span> {exercise.maxSeconds} s</div>}
            </div>
          </div>
        </div>
        <p className="text-xs text-zinc-500 mb-6">Échauffement recommandé avant l'effort. Ne forcez jamais dans la douleur — arrêtez-vous au moindre symptôme inhabituel.</p>
        <div className="flex gap-3">
          <button className="btn-primary flex-1 py-4 text-lg font-bold" onClick={beginTimer}>
            {exercise.kind === 'time' && exercise.lowerIsBetter ? 'Démarrer le chrono' : exercise.durationSec ? 'Démarrer le chrono' : 'Démarrer le chrono'}
          </button>
          <button className="btn-secondary py-4 px-6" onClick={() => persist(null)}>Annuler</button>
        </div>
      </div>
    )
  }

  // ---- Timer ----
  if (active.step === 'timer' && exercise) {
    const done = remaining === 0
    return (
      <div className="p-6 md:p-10 max-w-3xl mx-auto text-center">
        <h1 className="text-xl font-semibold mb-2">{exercise.name}</h1>
        <p className="text-zinc-500 mb-6">{done ? 'Terminé — notez le résultat' : active.startedAt ? 'En cours…' : 'En pause'}</p>
        <div className="mx-auto max-w-xl mb-8"><ExerciseVisual exercise={exercise} /></div>
        <div className="font-black tabular-nums mb-8 tracking-[-.08em]" style={{ fontSize: 'clamp(4rem, 18vw, 9rem)', lineHeight: 1, color: done ? '#ccff00' : 'white', textShadow: done ? '0 0 42px rgba(204,255,0,.25)' : '0 0 30px rgba(255,255,255,.08)' }}>
          {remaining !== null ? fmt(remaining) : fmt(elapsed)}
        </div>
        <div className="flex flex-wrap gap-3 justify-center">
          {active.startedAt
            ? <button className="btn-secondary px-8 py-4" onClick={pauseTimer}>Pause</button>
            : <button className="btn-primary px-8 py-4 font-bold" onClick={resumeTimer}>Reprendre</button>}
          <button className="btn-secondary px-8 py-4" onClick={resetTimer}>Réinitialiser</button>
          <button className="btn-primary px-8 py-4 font-bold" onClick={stopTimer}>Arrêter</button>
        </div>
        <p className="text-xs text-zinc-600 mt-6">Le chrono reste exact même si l'écran se met en veille (calcul horodaté).</p>
      </div>
    )
  }

  // ---- Result entry + confirmation ----
  if (active.step === 'result' && exercise) {
    const value = parseFloat(result)
    const valid = !isNaN(value) && value >= 0 && (exercise.maxSeconds ? value <= exercise.maxSeconds * 2 : true)
    return (
      <div className="p-6 md:p-10 max-w-3xl mx-auto">
        <h1 className="text-3xl font-extrabold tracking-tight mb-1">Résultat — {exercise.name}</h1>
        <p className="text-zinc-500 mb-6">Chrono mesuré : {fmt(elapsed)}. Saisissez la valeur mesurée sur le terrain.</p>
        <div className="card mb-6">
          <label className="block text-sm text-zinc-400 mb-2">Valeur ({exercise.unit})</label>
          <input type="number" inputMode="decimal" step="any" autoFocus
            className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-4 py-5 text-4xl font-bold text-center"
            value={result} onChange={e => setResult(e.target.value)} />
          {exercise.maxSeconds && <p className="text-xs text-zinc-500 mt-2">Plafond configuré : {exercise.maxSeconds} s.</p>}
        </div>
        <div className="card mb-6 bg-zinc-900/50">
          <p className="text-sm text-zinc-300">Confirmez : <strong>{valid ? `${value} ${exercise.unit}` : '— valeur invalide —'}</strong></p>
        </div>
        <div className="flex gap-3">
          <button className="btn-primary flex-1 py-4 font-bold" disabled={!valid} onClick={saveResult}>Confirmer</button>
          <button className="btn-secondary py-4 px-6" onClick={() => persist({ ...active!, step: 'timer' })}>Reprendre le chrono</button>
        </div>
      </div>
    )
  }

  // ---- Condition / RPE / safety ----
  if (active.step === 'condition' && cached) {
    return (
      <div className="p-6 md:p-10 max-w-3xl mx-auto">
        <h1 className="text-3xl font-extrabold tracking-tight mb-1">Condition physique</h1>
        <p className="text-zinc-500 mb-6">Résultat enregistré : {cached.value} {exercise?.unit}. Ces informations n'influencent jamais le score.</p>

        {safetyActive && (
          <div className="border-2 border-red-500 bg-red-500/10 rounded-lg p-4 mb-6">
            <p className="font-bold text-red-400 mb-1">⚠ Signalement sécurité actif</p>
            <p className="text-sm text-red-200">Arrêtez toute sollicitation supplémentaire. Ce participant est marqué « à revoir » : recommandez une évaluation médicale avant toute nouvelle évaluation.</p>
          </div>
        )}

        <div className="card mb-6">
          <h2 className="font-bold mb-3">Ressenti de l'effort (RPE 1–10)</h2>
          <div className="grid grid-cols-5 gap-2">
            {RPE_SCALE.map(r => (
              <button key={r.v} onClick={() => setRpe(r.v)} title={r.label}
                className={`py-3 rounded-lg font-bold transition ${rpe === r.v ? 'bg-[#ccff00] text-black' : 'bg-zinc-900 border border-zinc-800 text-zinc-300 hover:border-zinc-600'}`}>
                {r.v}
              </button>
            ))}
          </div>
          <p className="text-xs text-zinc-500 mt-2 text-center">{rpe ? RPE_SCALE[rpe - 1].label : 'Choisissez une valeur'}</p>
        </div>

        <div className="card mb-6">
          <h2 className="font-bold mb-3">État de condition</h2>
          <div className="flex flex-wrap gap-2">
            {CONDITION_LEVELS.map(c => (
              <button key={c.id} onClick={() => setCondition(c.id)}
                className="px-4 py-2.5 rounded-lg text-sm font-semibold border transition"
                style={condition === c.id ? { background: c.color, color: '#000', borderColor: c.color } : { borderColor: '#3f3f46', color: '#d4d4d8' }}>
                {c.label}
              </button>
            ))}
          </div>
          <p className="text-xs text-zinc-500 mt-3">Récupération conseillée : {condition === 'excellent' ? '24–48 h avant un nouvel effort intense' : condition === 'good' ? '48 h avant un nouvel effort intense' : condition === 'moderate' ? '48–72 h, effort léger autorisé' : condition === 'tired' ? '72 h, repos actif uniquement' : 'au moins 72–96 h, aucune séance intense avant rétablissement'}</p>
        </div>

        <div className="card mb-6">
          <h2 className="font-bold mb-3">Indicateurs de récupération (optionnel)</h2>
          <div className="grid grid-cols-2 gap-3 mb-3">
            <input className="bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2.5 text-sm" type="number" placeholder="FC post-effort (bpm)" value={hr1} onChange={e => setHr1(e.target.value)} />
            <input className="bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2.5 text-sm" type="number" placeholder="FC après 1 min (bpm)" value={hr2} onChange={e => setHr2(e.target.value)} />
          </div>
          <textarea className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2.5 text-sm" placeholder="Observations…" rows={2} value={notes} onChange={e => setNotes(e.target.value)} />
        </div>

        <div className="card mb-6">
          <h2 className="font-bold mb-3">Signaux d'alerte (optionnel)</h2>
          <div className="flex flex-wrap gap-2">
            {SAFETY_FLAGS.map(f => (
              <label key={f.id} className="flex items-center gap-2 text-sm bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 cursor-pointer">
                <input type="checkbox" className="accent-red-500" checked={flags.includes(f.id)} onChange={e => setFlags(e.target.checked ? [...flags, f.id] : flags.filter(x => x !== f.id))} />
                {f.label}
              </label>
            ))}
          </div>
        </div>

        <button className="btn-primary w-full py-4 font-bold" onClick={saveCondition}>Enregistrer et continuer</button>
      </div>
    )
  }

  // ---- Done ----
  return (
    <div className="p-6 md:p-10 max-w-3xl mx-auto text-center">
      <h1 className="text-3xl font-extrabold text-[#ccff00] mb-3">Exercice enregistré ✓</h1>
      <p className="text-zinc-400 mb-8">{participants.find(p => p.id === active.participantId)?.name} — {sessions.find(s => s.id === active.sessionId)?.name}</p>
      <div className="flex flex-wrap gap-3 justify-center">
        <button className="btn-primary px-6 py-4 font-bold" onClick={() => persist(null)}>Exercice suivant</button>
        <Link href="/leaderboard" className="btn-secondary px-6 py-4 inline-flex items-center">Voir le leaderboard</Link>
      </div>
    </div>
  )
}

export default function AssessmentPage() {
  return <Suspense fallback={<div className="p-8 text-zinc-500">Chargement…</div>}><AssessmentInner /></Suspense>
}
