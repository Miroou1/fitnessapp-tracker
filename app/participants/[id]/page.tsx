'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { getParticipant, getParticipantResults, getSessions } from '@/lib/db'
import { overallScore, levelFor, LEVELS } from '@/lib/scoring'
import { loadExerciseConfig, loadScoring, RPE_SCALE } from '@/lib/exercises'
import { scoreForValue } from '@/lib/scoring'
import { ArrowLeft, FileDown } from 'lucide-react'
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, ReferenceLine } from 'recharts'

type P = { id: string; name: string; age: number; height: number; weight: number; createdAt: Date }
type Res = { id: string; sessionId: string; exerciseId: string; value: number; rpe: number; condition: string; safetyFlags: string[]; timestamp: Date }

export default function ProfilePage() {
  const { id } = useParams<{ id: string }>()
  const [p, setP] = useState<P | null>(null)
  const [sessions, setSessions] = useState<{ id: string; name: string; date: Date }[]>([])
  const [perSession, setPerSession] = useState<{ name: string; date: string; score: number; completed: number; total: number; rpe: number; perEx: Record<string, number> }[]>([])
  const [exerciseNames, setExerciseNames] = useState<Record<string, string>>({})

  useEffect(() => {
    (async () => {
      const [pt, results, ses, exercises, scoring] = await Promise.all([getParticipant(id as string), getParticipantResults(id as string), getSessions(), loadExerciseConfig(), loadScoring()])
      if (!pt) return
      setP(pt as P)
      setExerciseNames(Object.fromEntries(exercises.map(e => [e.id, e.name])))
      const names: Record<string, string> = Object.fromEntries(exercises.map(e => [e.id, e.name]))
      const sorted = [...(ses as any[])].sort((a, b) => +new Date(a.date) - +new Date(b.date))
      setSessions(sorted)
      const rows = sorted.map(s => {
        const rs = results.filter(r => r.sessionId === s.id)
        const { score, completed, total, perExercise } = overallScore(rs as any, exercises, {}, scoring)
        const rpes = rs.map(r => r.rpe).filter(Boolean)
        return {
          name: s.name, date: new Date(s.date).toLocaleDateString('fr-FR'),
          score, completed, total,
          rpe: rpes.length ? Math.round(rpes.reduce((a, b) => a + b, 0) / rpes.length * 10) / 10 : 0,
          perEx: perExercise,
        }
      })
      setPerSession(rows)
    })()
  }, [id])

  if (!p) return <div className="p-8 text-zinc-500">Chargement…</div>

  const latest = [...perSession].reverse().find(s => s.completed > 0)
  const lvl = latest ? levelFor(latest.score) : null
  const allEx = exercisesUnion()
  function exercisesUnion() { return Object.keys(exerciseNames) }

  // personal bests per exercise (best score across sessions)
  const prs = allEx.map(exId => {
    const vals = perSession.filter(s => s.perEx[exId] !== undefined).map(s => ({ session: s.name, score: s.perEx[exId] }))
    return { exId, best: vals.length ? Math.max(...vals.map(v => v.score)) : null, session: vals.sort((a, b) => b.score - a.score)[0]?.session }
  }).filter(x => x.best !== null)

  const strengths = [...prs].sort((a, b) => b.best! - a.best!).slice(0, 2)
  const weaknesses = [...prs].sort((a, b) => a.best! - b.best!).slice(0, 2)

  async function downloadPDF() {
    const { default: jsPDF } = await import('jspdf')
    const doc = new jsPDF({ unit: 'pt', format: 'a4' })
    let y = 40
    doc.setFont('helvetica', 'bold'); doc.setFontSize(22); doc.text('FITRANK', 40, y)
    y += 16; doc.setFontSize(14); doc.text('Rapport individuel', 40, y); y += 26
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10)
    const info = [
      `${p!.name} — ${p!.age} ans · ${p!.height} cm · ${p!.weight} kg`,
      `Inscrit(e) le ${new Date(p!.createdAt).toLocaleDateString('fr-FR')}`,
      latest ? `Dernière évaluation : ${latest.name} (${latest.date}) — score ${latest.score}/100, niveau ${levelFor(latest.score).label}` : 'Aucun résultat enregistré.',
    ]
    for (const l of info) { doc.text(l, 40, y); y += 14 }
    y += 12
    doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.text('Performance par exercice (meilleur score)', 40, y); y += 6
    for (const pr of prs) {
      y += 15; doc.setFontSize(10); doc.setFont('helvetica', 'normal')
      doc.text(exerciseNames[pr.exId] ?? pr.exId, 40, y)
      doc.text(`${pr.best}/100 (${pr.session})`, 240, y)
      if (y > 780) { doc.addPage(); y = 40 }
    }
    y += 16; doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.text('Historique des sessions', 40, y); y += 6
    for (const s of perSession) {
      y += 15; doc.setFontSize(10); doc.setFont('helvetica', 'normal')
      doc.text(`${s.date} — ${s.name}`, 40, y)
      doc.text(s.completed ? `${s.score}/100 · ${levelFor(s.score).label} · ${s.completed}/${s.total} exercices` : 'incomplète', 300, y)
      if (y > 780) { doc.addPage(); y = 40 }
    }
    y += 26; doc.setFontSize(8); doc.setTextColor(130)
    doc.text('Généré localement par FITRANK — aucune donnée n\'a été transmise. RPE et condition n\'influencent jamais le score.', 40, y, { maxWidth: 515 })
    doc.save(`fitrank-rapport-${p!.name.replace(/\s+/g, '-').toLowerCase()}.pdf`)
  }

  return (
    <div className="p-6 md:p-10 max-w-5xl mx-auto">
      <Link href="/participants" className="text-sm text-zinc-400 hover:text-white inline-flex items-center gap-1 mb-4"><ArrowLeft size={14} />Participants</Link>

      <div className="flex items-center gap-4 mb-8">
        <div className="w-16 h-16 rounded-full bg-zinc-800 flex items-center justify-center font-bold text-xl text-[#ccff00]">{p.name.slice(0, 2).toUpperCase()}</div>
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">{p.name}</h1>
          <p className="text-zinc-500 text-sm">{p.age} ans · {p.height} cm · {p.weight} kg · inscrit(e) le {new Date(p.createdAt).toLocaleDateString('fr-FR')}</p>
        </div>
        {perSession.some(s => s.completed > 0) && (
          <button onClick={downloadPDF} className="btn-secondary text-sm py-2 px-4 ml-auto flex items-center gap-2">
            <FileDown size={16} />Rapport PDF
          </button>
        )}
      </div>

      {latest && lvl ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <div className="card"><p className="text-zinc-400 text-xs mb-1">Score global</p><p className="text-3xl font-black">{latest.score}<span className="text-base text-zinc-500">/100</span></p></div>
          <div className="card"><p className="text-zinc-400 text-xs mb-1">Niveau</p><p className="text-lg font-bold" style={{ color: lvl.color }}>{lvl.label}</p></div>
          <div className="card"><p className="text-zinc-400 text-xs mb-1">RPE moyen</p><p className="text-3xl font-black">{latest.rpe || '—'}</p></div>
          <div className="card"><p className="text-zinc-400 text-xs mb-1">Sessions</p><p className="text-3xl font-black">{perSession.filter(s => s.completed > 0).length}</p></div>
        </div>
      ) : (
        <div className="card text-zinc-500 mb-8">Aucun résultat enregistré pour ce participant.</div>
      )}

      {perSession.filter(s => s.completed > 0).length >= 2 && (
        <div className="card mb-8">
          <h2 className="font-bold mb-4">Progression du score global</h2>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={perSession.filter(s => s.completed > 0)}>
              <CartesianGrid stroke="#27272a" strokeDasharray="3 3" />
              <XAxis dataKey="date" tick={{ fill: '#a1a1aa', fontSize: 12 }} />
              <YAxis domain={[0, 100]} tick={{ fill: '#a1a1aa', fontSize: 12 }} />
              <Tooltip contentStyle={{ background: '#18181b', border: '1px solid #3f3f46', borderRadius: 8 }} />
              <Line type="monotone" dataKey="score" stroke="#ccff00" strokeWidth={2} dot={{ r: 4, fill: '#ccff00' }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {prs.length > 0 && (
        <div className="grid md:grid-cols-2 gap-6 mb-8">
          <div className="card">
            <h2 className="font-bold mb-3">Records personnels</h2>
            <ul className="space-y-2 text-sm">
              {prs.map(pr => (
                <li key={pr.exId} className="flex justify-between">
                  <span className="text-zinc-300">{exerciseNames[pr.exId]}</span>
                  <span className="font-bold text-[#ccff00]">{pr.best}/100 <span className="text-zinc-500 font-normal">({pr.session})</span></span>
                </li>
              ))}
            </ul>
          </div>
          <div className="card">
            <h2 className="font-bold mb-3">Forces & axes d'amélioration</h2>
            <p className="text-sm mb-2"><span className="text-green-400 font-semibold">Forces :</span> {strengths.map(s => exerciseNames[s.exId]).join(', ') || '—'}</p>
            <p className="text-sm"><span className="text-orange-400 font-semibold">À travailler :</span> {weaknesses.map(s => exerciseNames[s.exId]).join(', ') || '—'}</p>
            <p className="text-xs text-zinc-500 mt-3">Généré uniquement à partir des données enregistrées. La fatigue et le ressenti n'influencent jamais le score.</p>
          </div>
        </div>
      )}

      <div className="card">
        <h2 className="font-bold mb-3">Historique des sessions</h2>
        <table className="w-full text-sm">
          <thead><tr className="text-left text-zinc-500 border-b border-zinc-800"><th className="py-2">Session</th><th>Date</th><th>Exercices</th><th>Score</th><th>Niveau</th></tr></thead>
          <tbody>
            {perSession.map((s, i) => {
              const l = levelFor(s.score)
              return (
                <tr key={i} className="border-b border-zinc-800/50">
                  <td className="py-2.5">{s.name}</td>
                  <td className="text-zinc-400">{s.date}</td>
                  <td className="text-zinc-400">{s.completed}/{s.total}</td>
                  <td className="font-bold tabular-nums">{s.completed ? s.score : '—'}</td>
                  <td style={{ color: l.color }} className="font-semibold text-xs">{s.completed ? l.label : '—'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
