'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { getSessions, getSessionResults, getParticipants, exportBackup } from '@/lib/db'
import { overallScore, levelFor } from '@/lib/scoring'
import { loadExerciseConfig, loadScoring } from '@/lib/exercises'
import { toCSV, download, downloadJSON } from '@/lib/csv'
import { FileText, FileSpreadsheet, FileArchive } from 'lucide-react'
import type { Exercise } from '@/lib/exercises'
type Row = { exerciseId: string; value: number }

type S = { id: string; name: string; date: Date }

export default function ReportsPage() {
  const [sessions, setSessions] = useState<S[]>([])
  const [sessionId, setSessionId] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    (async () => {
      const s = (await getSessions()) as S[]
      setSessions(s)
      if (s.length) setSessionId(s[0].id)
    })()
  }, [])

  async function collect(id: string) {
    const [results, participants, exercises, scoring] = await Promise.all([getSessionResults(id), getParticipants(), loadExerciseConfig(), loadScoring()])
    const byP = new Map<string, Row[]>()
    for (const r of results) {
      const list = byP.get(r.participantId) ?? []
      list.push({ exerciseId: r.exerciseId, value: r.value })
      byP.set(r.participantId, list)
    }
    const rows = (participants as any[]).map(p => {
      const o = overallScore(byP.get(p.id) ?? [], exercises, {}, scoring)
      return { participant: p, ...o }
    })
    return { results, participants, exercises: exercises as Exercise[], byP, rows }
  }

  const sessionName = () => (sessions.find(s => s.id === sessionId)?.name ?? 'session').replace(/\s+/g, '-').toLowerCase()

  async function csvLeaderboard() {
    setBusy(true)
    try {
      const { exercises, byP, rows } = await collect(sessionId)
      const header = ['Rang', 'Nom', 'Score global', 'Niveau', 'Complétude',
        ...exercises.map(e => `${e.name} — valeur (${e.unit})`), ...exercises.map(e => `${e.name} — score`)]
      const complete = rows.filter(r => r.completed === r.total).sort((a, b) => b.score - a.score)
      const body = rows.map(r => {
        const rank = complete.indexOf(r) + 1 || ''
        return [rank, r.participant.name, r.score, levelFor(r.score).label, `${r.completed}/${r.total}`,
          ...exercises.map(e => String(byP.get(r.participant.id)?.find(x => x.exerciseId === e.id)?.value ?? '')),
          ...exercises.map(e => r.perExercise[e.id] ?? '')]
      })
      download(`leaderboard-${sessionName()}.csv`, toCSV([header, ...body]), 'text/csv')
    } finally { setBusy(false) }
  }

  async function csvSession() {
    setBusy(true)
    try {
      const { results, participants } = await collect(sessionId)
      const header = ['Participant', 'Exercice', 'Valeur', 'RPE (1–10)', 'Condition', 'Signaux de sécurité', 'FC post-effort', 'FC après 1 min', 'Notes', 'Horodatage']
      const exName: Record<string, string> = Object.fromEntries((await loadExerciseConfig()).map(e => [e.id, e.name]))
      const rows = (results as any[]).map(r => [
        (participants as any[]).find(p => p.id === r.participantId)?.name ?? r.participantId,
        exName[r.exerciseId] ?? r.exerciseId, r.value, r.rpe ?? '', r.condition ?? '',
        (r.safetyFlags ?? []).join('; '), r.hr1 ?? '', r.hr2 ?? '', r.notes ?? '',
        new Date(r.timestamp).toLocaleString('fr-FR')])
      download(`resultats-${sessionName()}.csv`, toCSV([header, ...rows]), 'text/csv')
    } finally { setBusy(false) }
  }

  async function csvParticipants() {
    setBusy(true)
    try {
      const { exercises, rows } = await collect(sessionId)
      const header = ['Nom', 'Âge', 'Score global', 'Niveau', 'Exercices complétés', ...exercises.map(e => `${e.name} — score`)]
      const body = rows.map(r => [r.participant.name, r.participant.age, r.score, levelFor(r.score).label, `${r.completed}/${r.total}`, ...exercises.map(e => r.perExercise[e.id] ?? '')])
      download(`statistiques-participants-${sessionName()}.csv`, toCSV([header, ...body]), 'text/csv')
    } finally { setBusy(false) }
  }

  async function pdfSession() {
    setBusy(true)
    try {
      const { exercises, rows } = await collect(sessionId)
      const { default: jsPDF } = await import('jspdf')
      const doc = new jsPDF({ unit: 'pt', format: 'a4' })
      const session = sessions.find(s => s.id === sessionId)
      const complete = rows.filter(r => r.completed === r.total).sort((a, b) => b.score - a.score)
      let y = 40
      doc.setFont('helvetica', 'bold'); doc.setFontSize(22); doc.text('FITRANK', 40, y)
      y += 16; doc.setFontSize(14); doc.text('Rapport de session', 40, y); y += 26
      doc.setFont('helvetica', 'normal'); doc.setFontSize(10)
      const info = [
        `Session : ${session?.name ?? '—'}`,
        `Date : ${session ? new Date(session.date).toLocaleDateString('fr-FR') : '—'}`,
        `Participants : ${rows.length} · Évaluations complètes : ${complete.length}`,
        `Score moyen : ${rows.length ? Math.round(rows.reduce((a, r) => a + r.score, 0) / rows.length) : 0}/100`,
      ]
      for (const l of info) { doc.text(l, 40, y); y += 14 }
      y += 16
      doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.text('Classement final', 40, y); y += 6
      for (let i = 0; i < complete.length; i++) {
        const r = complete[i]
        y += 16
        doc.setFontSize(10)
        doc.setFont('helvetica', 'bold'); doc.text(`${i + 1}. ${r.participant.name}`, 40, y)
        doc.text(`${r.score}/100 · ${levelFor(r.score).label}`, 300, y)
        doc.setFont('helvetica', 'normal'); doc.text(`${r.completed}/${r.total} exercices`, 460, y)
        if (y > 780) { doc.addPage(); y = 40 }
      }
      if (!complete.length) { y += 16; doc.setFontSize(10); doc.setFont('helvetica', 'normal'); doc.text('Aucune évaluation complète pour cette session.', 40, y) }
      y += 30; doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.text('Scores par exercice', 40, y); y += 6
      for (const r of rows) {
        y += 16
        doc.setFontSize(10)
        doc.setFont('helvetica', 'bold'); doc.text(r.participant.name, 40, y)
        doc.setFont('helvetica', 'normal')
        doc.text(exercises.map(e => `${e.name} : ${r.perExercise[e.id] ?? '—'}`).join('   '), 200, y)
        if (y > 780) { doc.addPage(); y = 40 }
      }
      y += 26; doc.setFontSize(8); doc.setTextColor(130)
      doc.text('Généré localement par FITRANK — aucune donnée n\'a été transmise. RPE et condition sont enregistrés séparément : ils n\'influencent jamais le score.', 40, y, { maxWidth: 515 })
      doc.save(`fitrank-rapport-${sessionName()}.pdf`)
    } finally { setBusy(false) }
  }

  async function jsonBackup() {
    downloadJSON(await exportBackup(), `fitrank-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`)
  }

  const csvBtn = (fn: () => void, label: string) => (
    <button onClick={fn} disabled={busy || !sessionId} className="btn-secondary text-sm py-3 disabled:opacity-40">{label}</button>
  )

  return (
    <div className="p-6 md:p-10 max-w-4xl mx-auto">
      <h1 className="text-3xl font-extrabold tracking-tight mb-1">Rapports</h1>
      <p className="text-zinc-500 mb-8">Tout est généré localement, puis téléchargé sur votre appareil.</p>

      {sessions.length > 0 ? (
        <>
          <select className="bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2.5 text-sm mb-6" value={sessionId} onChange={e => setSessionId(e.target.value)}>
            {sessions.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>

          <div className="grid md:grid-cols-2 gap-4 mb-6">
            <button onClick={pdfSession} disabled={busy} className="card text-left hover:border-[#ccff00] transition disabled:opacity-40">
              <FileText className="text-[#ccff00] mb-2" size={22} />
              <p className="font-bold mb-1">Rapport PDF de session</p>
              <p className="text-xs text-zinc-500">Classement final, podium, scores individuels et résultats par exercice.</p>
            </button>
            <button onClick={jsonBackup} className="card text-left hover:border-[#ccff00] transition">
              <FileArchive className="text-[#ccff00] mb-2" size={22} />
              <p className="font-bold mb-1">Exporter une sauvegarde complète</p>
              <p className="text-xs text-zinc-500">JSON : toutes les données, la date d'export et la version de l'application.</p>
            </button>
          </div>

          <div className="card">
            <h2 className="flex items-center gap-2 font-bold mb-4"><FileSpreadsheet size={18} className="text-[#ccff00]" />Exports CSV</h2>
            <div className="grid md:grid-cols-2 gap-3">
              {csvBtn(csvLeaderboard, 'Classement complet')}
              {csvBtn(csvSession, 'Résultats bruts + condition')}
              {csvBtn(csvParticipants, 'Statistiques par participant')}
              {csvBtn(csvParticipants, 'Performance par exercice')}
            </div>
            <p className="text-xs text-zinc-500 mt-3">« Performance par exercice » et « Statistiques par participant » produisent le même fichier : les scores par exercice y figurent en colonnes. Les valeurs brutes, RPE et condition sont dans « Résultats bruts ».</p>
          </div>
        </>
      ) : (
        <div className="card text-zinc-500 text-center py-8">Aucune session. <Link href="/sessions" className="text-[#ccff00] underline">Créez-en une</Link> d'abord.</div>
      )}
    </div>
  )
}
