'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { getParticipants, getSessions, getSessionResults } from '@/lib/db'
import { overallScore } from '@/lib/scoring'
import { DEFAULT_EXERCISES } from '@/lib/exercises'
import { Users, ClipboardList, TrendingUp, ArrowRight, Activity, Sparkles } from 'lucide-react'
import { ExerciseVisual } from '@/components/exercise-visual'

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
      <div className="relative overflow-hidden rounded-[2rem] border border-white/10 bg-zinc-950/80 p-6 md:p-9 mb-8">
        <div className="absolute -right-20 -top-32 h-72 w-72 rounded-full bg-[#ccff00]/10 blur-3xl" />
        <div className="relative flex flex-col md:flex-row md:items-end md:justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 text-[#ccff00] text-xs font-bold tracking-[.2em] mb-4"><Sparkles size={14} /> PERFORMANCE CONTROL ROOM</div>
            <h1 className="text-4xl md:text-5xl font-black tracking-[-.05em] mb-2">Tableau de bord</h1>
            <p className="text-zinc-400 max-w-lg">La forme du jour, les tendances et les prochains tests réunis au même endroit.</p>
          </div>
          <div className="text-left md:text-right"><p className="text-xs text-zinc-500 mb-1">État du système</p><p className="flex items-center gap-2 md:justify-end font-semibold"><span className="h-2 w-2 rounded-full bg-[#ccff00] shadow-[0_0_14px_#ccff00]" /> Données locales actives</p></div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <div className="card flex items-center gap-4"><div className="p-3 rounded-2xl bg-[#ccff00]/10"><Users className="text-[#ccff00]" size={24} /></div><div><p className="text-zinc-400 text-sm">Participants</p><p className="text-3xl font-black tabular-nums">{data.p}</p></div></div>
        <div className="card flex items-center gap-4"><div className="p-3 rounded-2xl bg-sky-400/10"><ClipboardList className="text-sky-300" size={24} /></div><div><p className="text-zinc-400 text-sm">Sessions</p><p className="text-3xl font-black tabular-nums">{data.s}</p></div></div>
        <div className="card flex items-center gap-4"><div className="p-3 rounded-2xl bg-violet-400/10"><TrendingUp className="text-violet-300" size={24} /></div><div><p className="text-zinc-400 text-sm">Score moyen</p><p className="text-3xl font-black tabular-nums">{data.score}<span className="text-lg text-zinc-500">/100</span></p></div></div>
      </div>

      <div className="grid lg:grid-cols-[1.25fr_.75fr] gap-4">
        <div className="card"><div className="flex items-center justify-between mb-4"><div><p className="text-xs text-[#ccff00] font-bold tracking-[.16em]">LIVE READOUT</p><h2 className="text-xl font-bold mt-1">Dernière session</h2></div><Activity className="text-zinc-600" /></div>{data.last ? <p className="text-zinc-300 text-lg">{data.last.name} <span className="text-zinc-600">/</span> {data.last.date}</p> : <p className="text-zinc-500 mb-4">Aucune session. Créez une session puis lancez une évaluation en direct.</p>}<div className="flex flex-wrap gap-3 mt-6"><Link href="/sessions" className="btn-primary inline-flex items-center gap-2 text-sm">Créer une session <ArrowRight size={16} /></Link><Link href="/assessment" className="btn-secondary inline-flex items-center gap-2 text-sm">Séance en direct <ArrowRight size={16} /></Link></div></div>
        <div className="card p-3"><ExerciseVisual exercise={DEFAULT_EXERCISES[3]} /><div className="px-3 pt-3 pb-1"><p className="text-xs text-zinc-500">Focus du protocole</p><p className="font-bold">{DEFAULT_EXERCISES[3].name}</p></div></div>
      </div>
    </div>
  )
}
