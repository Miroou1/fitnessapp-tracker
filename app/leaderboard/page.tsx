'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { getSessions, getSessionResults, getParticipants } from '@/lib/db'
import { overallScore, LEVELS, levelFor } from '@/lib/scoring'
import { loadExerciseConfig } from '@/lib/exercises'
import { Search, Maximize2, X, Trophy } from 'lucide-react'

type Row = { exerciseId: string; value: number }
type Entry = { id: string; name: string; score: number; completed: number; total: number }

export default function LeaderboardPage() {
  const [sessions, setSessions] = useState<{ id: string; name: string }[]>([])
  const [sessionId, setSessionId] = useState('')
  const [entries, setEntries] = useState<Entry[]>([])
  const [q, setQ] = useState('')
  const [level, setLevel] = useState('')
  const [full, setFull] = useState(false)

  useEffect(() => {
    (async () => {
      const s = (await getSessions()) as any[]
      setSessions(s)
      if (s.length) setSessionId(s[0].id)
    })()
  }, [])

  const load = async (id: string) => {
    const [results, participants, exercises] = await Promise.all([getSessionResults(id), getParticipants(), loadExerciseConfig()])
    const byP = new Map<string, Row[]>()
    for (const r of results) {
      const list = byP.get(r.participantId) ?? []
      list.push({ exerciseId: r.exerciseId, value: r.value })
      byP.set(r.participantId, list)
    }
    const out: Entry[] = participants.map(p => {
      const { score, completed, total } = overallScore(byP.get(p.id) ?? [], exercises)
      return { id: p.id, name: p.name, score, completed, total }
    })
    // participants with at least one result, ranked; complete vs incomplete separated
    out.sort((a, b) => {
      const aFull = a.completed === a.total, bFull = b.completed === b.total
      if (aFull !== bFull) return aFull ? -1 : 1
      return b.score - a.score
    })
    setEntries(out)
  }

  useEffect(() => { if (sessionId) load(sessionId) }, [sessionId])

  const complete = entries.filter(e => e.completed === e.total)
  const incomplete = entries.filter(e => e.completed < e.total)
  const shown = (list: Entry[]) => list.filter(e =>
    e.name.toLowerCase().includes(q.toLowerCase()) && (!level || levelFor(e.score).id === level))

  if (full) return <Fullscreen entries={entries} sessions={sessions} sessionId={sessionId} refresh={() => load(sessionId)} onExit={() => setFull(false)} />

  return (
    <div className="p-6 md:p-10 max-w-5xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight mb-1">Leaderboard</h1>
          <p className="text-zinc-500">Classement officiel — évaluations complètes uniquement.</p>
        </div>
        <button onClick={() => setFull(true)} className="btn-secondary text-sm inline-flex items-center gap-2"><Maximize2 size={16} />Mode compétition</button>
      </div>

      <div className="flex flex-wrap gap-3 mb-6">
        <select className="bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2.5 text-sm" value={sessionId} onChange={e => setSessionId(e.target.value)}>
          {sessions.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <div className="relative flex-1 min-w-48">
          <Search size={16} className="absolute left-3 top-3 text-zinc-500" />
          <input className="w-full bg-zinc-900 border border-zinc-800 rounded-lg pl-9 pr-3 py-2.5 text-sm" placeholder="Rechercher un participant…" value={q} onChange={e => setQ(e.target.value)} />
        </div>
        <select className="bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2.5 text-sm" value={level} onChange={e => setLevel(e.target.value)}>
          <option value="">Tous les niveaux</option>
          {LEVELS.map(l => <option key={l.id} value={l.id}>{l.label}</option>)}
        </select>
      </div>

      {sessions.length === 0 && <div className="card text-zinc-500 text-center py-8">Aucune session. <Link href="/sessions" className="text-[#ccff00] underline">Créez-en une</Link>.</div>}

      <div className="space-y-2">
        {complete.length === 0 && <div className="card text-zinc-500 text-center py-6">Aucune évaluation complète pour cette session.</div>}
        {shown(complete).map((e, i) => <RankRow key={e.id} entry={e} rank={i + 1} official />)}
      </div>

      {incomplete.length > 0 && (
        <>
          <h2 className="text-sm text-zinc-500 mt-8 mb-3">Évaluations incomplètes — hors classement officiel</h2>
          <div className="space-y-2">
            {shown(incomplete).map((e, i) => <RankRow key={e.id} entry={e} rank={i + 1} official={false} />)}
          </div>
        </>
      )}
    </div>
  )
}

function RankRow({ entry, rank, official }: { entry: Entry; rank: number; official: boolean }) {
  const lvl = levelFor(entry.score)
  const podium = rank <= 3 && official
  return (
    <Link href={`/participants/${entry.id}`} className={`card flex items-center gap-4 py-4 !px-4 block hover:border-[#ccff00] transition ${!official ? 'opacity-70' : ''}`}>
      <span className={`w-10 text-center font-black ${podium ? 'text-[#ccff00] text-2xl' : 'text-zinc-500 text-lg'}`}>{podium ? ['🥇', '🥈', '🥉'][rank - 1] : rank}</span>
      <div className="w-10 h-10 rounded-full bg-zinc-800 flex items-center justify-center font-bold text-sm text-[#ccff00] shrink-0">
        {entry.name.slice(0, 2).toUpperCase()}
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-semibold truncate">{entry.name}</p>
        <p className="text-xs text-zinc-500">{entry.completed}/{entry.total} exercices{!official ? ' · incomplet' : ''}</p>
      </div>
      <div className="text-right">
        <p className="text-2xl font-black tabular-nums">{entry.score}</p>
        <span className="text-xs font-bold" style={{ color: lvl.color }}>{lvl.label}</span>
      </div>
    </Link>
  )
}

function Fullscreen({ entries, sessions, sessionId, refresh, onExit }: { entries: Entry[]; sessions: { id: string; name: string }[]; sessionId: string; refresh: () => void; onExit: () => void }) {
  const complete = entries.filter(e => e.completed === e.total)
  const sessionName = sessions.find(s => s.id === sessionId)?.name ?? ''
  return (
    <div className="fixed inset-0 z-50 bg-black p-8 overflow-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <p className="text-4xl font-black tracking-tight text-[#ccff00]">FITRANK</p>
          <p className="text-zinc-500 text-lg">{sessionName}</p>
        </div>
        <div className="flex gap-3">
          <button onClick={refresh} className="btn-secondary px-6 py-3">Actualiser</button>
          <button onClick={() => { document.exitFullscreen?.(); onExit() }} className="btn-secondary px-4 py-3"><X size={20} /></button>
        </div>
      </div>
      <div className="max-w-6xl mx-auto">
        <div className="flex items-end justify-center gap-6 mb-10">
          {[complete[1], complete[0], complete[2]].map((e, i) => e && (
            <div key={e.id} className="text-center" style={{ order: i === 1 ? 0 : i === 0 ? -1 : 1 }}>
              <div className="flex items-end justify-center mb-2">
                <div className={`rounded-t-lg bg-gradient-to-t ${i === 1 ? 'w-44 h-48 from-[#ccff00]/30' : i === 0 ? 'w-36 h-32 from-zinc-400/30' : 'w-36 h-24 from-amber-700/30'}`} />
              </div>
              <p className="text-4xl">{['🥈', '🥇', '🥉'][i]}</p>
              <p className="text-2xl font-bold mt-1">{e.name}</p>
              <p className="text-6xl font-black text-[#ccff00] tabular-nums">{e.score}</p>
              <p className="text-lg font-bold" style={{ color: levelFor(e.score).color }}>{levelFor(e.score).label}</p>
            </div>
          ))}
        </div>
        <div className="space-y-2">
          {complete.map((e, i) => {
            const lvl = levelFor(e.score)
            return (
              <div key={e.id} className="flex items-center gap-4 bg-zinc-900 rounded-lg px-6 py-4">
                <span className="text-2xl font-black w-12">{i + 1}</span>
                <span className="text-2xl font-bold flex-1">{e.name}</span>
                <span className="text-xs font-bold text-zinc-500">{e.completed}/{e.total}</span>
                <span className="text-3xl font-black tabular-nums w-20 text-right">{e.score}</span>
                <span className="text-sm font-bold w-40 text-right" style={{ color: lvl.color }}>{lvl.label}</span>
              </div>
            )
          })}
          {complete.length === 0 && <p className="text-zinc-500 text-center py-12">Aucune évaluation complète.</p>}
        </div>
      </div>
    </div>
  )
}
