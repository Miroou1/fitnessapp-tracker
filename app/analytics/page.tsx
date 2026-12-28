'use client'

import { useEffect, useState } from 'react'
import { getSessions, getSessionResults, getParticipants } from '@/lib/db'
import { overallScore, levelFor, LEVELS } from '@/lib/scoring'
import { loadExerciseConfig, loadScoring } from '@/lib/exercises'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell } from 'recharts'

type Row = { exerciseId: string; value: number }

export default function AnalyticsPage() {
  const [stats, setStats] = useState<{
    sessionAvgs: { name: string; avg: number; best: number; n: number }[]
    exAvgs: { name: string; avg: number }[]
    levelDist: { label: string; count: number; color: string }[]
    completion: { done: number; partial: number }
  } | null>(null)

  useEffect(() => {
    (async () => {
      const [ses, participants, exercises, scoring] = await Promise.all([getSessions(), getParticipants(), loadExerciseConfig(), loadScoring()])
      const sessionAvgs: { name: string; avg: number; best: number; n: number }[] = []
      const exSums: Record<string, { sum: number; n: number }> = {}
      const levelCounts: Record<string, number> = {}
      let done = 0, partial = 0

      for (const s of [...(ses as any[])].sort((a, b) => +new Date(a.date) - +new Date(b.date))) {
        const results = await getSessionResults(s.id)
        if (!results.length) continue
        const byP = new Map<string, Row[]>()
        for (const r of results) {
          const list = byP.get(r.participantId) ?? []
          list.push({ exerciseId: r.exerciseId, value: r.value })
          byP.set(r.participantId, list)
        }
        let sum = 0, n = 0, best = 0
        for (const rows of byP.values()) {
          const { score, completed, total, perExercise } = overallScore(rows, exercises, {}, scoring)
          if (completed === 0) continue
          sum += score; n++; best = Math.max(best, score)
          completed === total ? done++ : partial++
          const lvl = levelFor(score).id
          levelCounts[lvl] = (levelCounts[lvl] ?? 0) + 1
          for (const [exId, sc] of Object.entries(perExercise)) {
            exSums[exId] = exSums[exId] ?? { sum: 0, n: 0 }
            exSums[exId].sum += sc; exSums[exId].n++
          }
        }
        if (n) sessionAvgs.push({ name: s.name, avg: Math.round(sum / n), best, n })
      }

      setStats({
        sessionAvgs,
        exAvgs: Object.entries(exSums).map(([exId, v]) => ({ name: exercises.find(e => e.id === exId)?.name ?? exId, avg: Math.round(v.sum / v.n) })),
        levelDist: LEVELS.map(l => ({ label: l.label, count: levelCounts[l.id] ?? 0, color: l.color })),
        completion: { done, partial },
      })
    })()
  }, [])

  if (!stats) return <div className="p-8 text-zinc-500">Chargement…</div>

  return (
    <div className="p-6 md:p-10 max-w-5xl mx-auto">
      <h1 className="text-3xl font-extrabold tracking-tight mb-1">Analytics</h1>
      <p className="text-zinc-500 mb-8">Statistiques calculées localement sur vos données enregistrées.</p>

      {stats.sessionAvgs.length === 0 ? (
        <div className="card text-zinc-500 text-center py-8">Pas encore de données. Lancez une évaluation pour voir les analyses.</div>
      ) : (
        <>
          <div className="grid md:grid-cols-2 gap-6 mb-6">
            <div className="card">
              <h2 className="font-bold mb-4">Score moyen par session</h2>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={stats.sessionAvgs}>
                  <CartesianGrid stroke="#27272a" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: '#a1a1aa', fontSize: 11 }} interval={0} angle={-12} textAnchor="end" height={50} />
                  <YAxis domain={[0, 100]} tick={{ fill: '#a1a1aa', fontSize: 12 }} />
                  <Tooltip contentStyle={{ background: '#18181b', border: '1px solid #3f3f46', borderRadius: 8 }} cursor={{ fill: '#27272a55' }} />
                  <Bar dataKey="avg" name="Score moyen" radius={[4, 4, 0, 0]} maxBarSize={48}>
                    {stats.sessionAvgs.map((_, i) => <Cell key={i} fill="#ccff00" />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
              <p className="text-xs text-zinc-500 mt-2">Meilleur score global : {Math.max(...stats.sessionAvgs.map(s => s.best))} · {stats.sessionAvgs.length} session(s) avec résultats.</p>
            </div>
            <div className="card">
              <h2 className="font-bold mb-4">Répartition des niveaux</h2>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={stats.levelDist}>
                  <CartesianGrid stroke="#27272a" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} interval={0} />
                  <YAxis allowDecimals={false} tick={{ fill: '#a1a1aa', fontSize: 12 }} />
                  <Tooltip contentStyle={{ background: '#18181b', border: '1px solid #3f3f46', borderRadius: 8 }} cursor={{ fill: '#27272a55' }} />
                  <Bar dataKey="count" name="Participants" radius={[4, 4, 0, 0]} maxBarSize={48}>
                    {stats.levelDist.map((l, i) => <Cell key={i} fill={l.color} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="card mb-6">
            <h2 className="font-bold mb-4">Score moyen par exercice (toutes sessions)</h2>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={stats.exAvgs} layout="vertical">
                <CartesianGrid stroke="#27272a" strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" domain={[0, 100]} tick={{ fill: '#a1a1aa', fontSize: 12 }} />
                <YAxis type="category" dataKey="name" width={120} tick={{ fill: '#a1a1aa', fontSize: 12 }} />
                <Tooltip contentStyle={{ background: '#18181b', border: '1px solid #3f3f46', borderRadius: 8 }} cursor={{ fill: '#27272a55' }} />
                <Bar dataKey="avg" name="Score moyen" fill="#ccff00" radius={[0, 4, 4, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="card"><p className="text-zinc-400 text-xs mb-1">Évaluations complètes</p><p className="text-3xl font-black">{stats.completion.done}</p></div>
            <div className="card"><p className="text-zinc-400 text-xs mb-1">Évaluations partielles</p><p className="text-3xl font-black">{stats.completion.partial}</p></div>
          </div>
        </>
      )}
    </div>
  )
}
