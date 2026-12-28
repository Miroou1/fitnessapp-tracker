'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { getParticipants, getSessions, getSessionResults } from '@/lib/db'
import { overallScore } from '@/lib/scoring'
import { DEFAULT_EXERCISES } from '@/lib/exercises'
import { Users, ClipboardList, TrendingUp, ArrowRight } from 'lucide-react'

type Row = { exerciseId: string; value: number }

export default function Dashboard() {
  const [data, setData] = useState<{ p: number; s: number; score: number; last?: { name: string; date: string } } | null>(null)

  useEffect(() => {
    (async () => {
      const [participants, sessions] = await Promise.all([getParticipants(), getSessions()])
      const sorted = [...sessions].sort((a, b) => +new Date(b.date) - +new Date(a.date))
      const last = sorted[0]
      // average overall score across every session that has results
      let sum = 0, count = 0
      for (const s of sorted) {
        const results = await getSessionResults(s.id)
        if (!results.length) continue
        const byParticipant = new Map<string, Row[]>()
        for (const r of results) {
          const list = byParticipant.get(r.participantId) ?? []
          list.push({ exerciseId: r.exerciseId, value: r.value })
          byParticipant.set(r.participantId, list)
        }
        for (const rows of byParticipant.values()) {
          const { score, completed } = overallScore(rows, DEFAULT_EXERCISES)
          if (completed > 0) { sum += score; count++ }
        }
      }
      setData({
        p: participants.length,
        s: sessions.length,
        score: count ? Math.round(sum / count) : 0,
        last: last ? { name: last.name, date: new Date(last.date).toLocaleDateString('fr-FR') } : undefined,
      })
    })()
  }, [])

  if (!data) return <div className="p-8 text-zinc-500">Chargement…</div>

  return (
    <div className="p-6 md:p-10 max-w-6xl mx-auto">
      <h1 className="text-3xl font-extrabold tracking-tight mb-1">Tableau de bord</h1>
      <p className="text-zinc-500 mb-8">Vue d'ensemble de vos évaluations physiques.</p>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <div className="card flex items-center gap-4">
          <div className="p-3 rounded-lg bg-zinc-800"><Users className="text-[#ccff00]" size={24} /></div>
          <div>
            <p className="text-zinc-400 text-sm">Participants</p>
            <p className="text-3xl font-bold">{data.p}</p>
          </div>
        </div>
        <div className="card flex items-center gap-4">
          <div className="p-3 rounded-lg bg-zinc-800"><ClipboardList className="text-[#ccff00]" size={24} /></div>
          <div>
            <p className="text-zinc-400 text-sm">Sessions</p>
            <p className="text-3xl font-bold">{data.s}</p>
          </div>
        </div>
        <div className="card flex items-center gap-4">
          <div className="p-3 rounded-lg bg-zinc-800"><TrendingUp className="text-[#ccff00]" size={24} /></div>
          <div>
            <p className="text-zinc-400 text-sm">Score moyen (toutes sessions)</p>
            <p className="text-3xl font-bold">{data.score}<span className="text-lg text-zinc-500">/100</span></p>
          </div>
        </div>
      </div>

      <div className="card">
        <h2 className="text-lg font-bold mb-3">Dernière session</h2>
        {data.last ? (
          <p className="text-zinc-300">{data.last.name} — {data.last.date}</p>
        ) : (
          <p className="text-zinc-500 mb-4">Aucune session. Créez une session puis lancez une évaluation en direct.</p>
        )}
        <div className="flex gap-3 mt-4">
          <Link href="/sessions" className="btn-primary inline-flex items-center gap-2 text-sm">Sessions <ArrowRight size={16} /></Link>
          <Link href="/assessment" className="btn-secondary inline-flex items-center gap-2 text-sm">Séance en direct <ArrowRight size={16} /></Link>
        </div>
      </div>
    </div>
  )
}
