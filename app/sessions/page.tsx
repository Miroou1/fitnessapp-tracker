'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { getSessions, addSession, updateSession, deleteSession } from '@/lib/db'
import { DEFAULT_EXERCISES, EXERCISES_KEY, loadExerciseConfig } from '@/lib/exercises'
import { Plus, Trash2, PlayCircle } from 'lucide-react'

type S = { id: string; name: string; date: Date; status: 'planned' | 'in_progress' | 'completed'; exercises: string[] }

const STATUS_LABEL = { planned: 'Planifiée', in_progress: 'En cours', completed: 'Terminée' } as const

export default function SessionsPage() {
  const [list, setList] = useState<S[]>([])
  const [exercises, setExercises] = useState(DEFAULT_EXERCISES)
  const [name, setName] = useState('')
  const [picked, setPicked] = useState<string[]>(DEFAULT_EXERCISES.filter(e => e.enabled).map(e => e.id))

  const load = async () => {
    setExercises(await loadExerciseConfig())
    setList((await getSessions()) as S[])
  }
  useEffect(() => { load() }, [])

  async function create() {
    if (!name.trim() || picked.length === 0) return
    await addSession(name.trim(), picked)
    setName(''); load()
  }

  async function remove(s: S) {
    if (!confirm(`Supprimer la session « ${s.name} » et tous ses résultats ?`)) return
    await deleteSession(s.id); load()
  }

  async function setStatus(s: S, status: S['status']) {
    await updateSession({ ...s, status }); load()
  }

  return (
    <div className="p-6 md:p-10 max-w-5xl mx-auto">
      <h1 className="text-3xl font-extrabold tracking-tight mb-1">Sessions d'évaluation</h1>
      <p className="text-zinc-500 mb-8">Organisez vos séances de test.</p>

      <div className="card mb-8">
        <h2 className="flex items-center gap-2 text-lg font-bold mb-4"><Plus size={18} className="text-[#ccff00]" />Nouvelle session</h2>
        <input className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2.5 text-sm mb-3" placeholder="Nom de la session (ex. Évaluation janvier)" value={name} onChange={e => setName(e.target.value)} />
        <p className="text-xs text-zinc-500 mb-2">Exercices inclus :</p>
        <div className="flex flex-wrap gap-2 mb-4">
          {exercises.filter(e => e.enabled).map(e => (
            <label key={e.id} className="flex items-center gap-2 text-sm bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 cursor-pointer">
              <input type="checkbox" checked={picked.includes(e.id)} onChange={ev => setPicked(ev.target.checked ? [...picked, e.id] : picked.filter(x => x !== e.id))} className="accent-[#ccff00]" />
              {e.name}
            </label>
          ))}
        </div>
        <button className="btn-primary text-sm" onClick={create} disabled={!name.trim() || picked.length === 0}>Créer la session</button>
      </div>

      <div className="space-y-3">
        {list.length === 0 && <div className="card text-zinc-500 text-center py-8">Aucune session. Créez-en une ci-dessus.</div>}
        {list.map(s => (
          <div key={s.id} className="card flex flex-wrap items-center gap-3">
            <div className="flex-1 min-w-40">
              <p className="font-semibold">{s.name}</p>
              <p className="text-xs text-zinc-500">{new Date(s.date).toLocaleDateString('fr-FR')} · {s.exercises.length} exercice(s) · <span className={s.status === 'completed' ? 'text-green-400' : s.status === 'in_progress' ? 'text-[#ccff00]' : 'text-zinc-400'}>{STATUS_LABEL[s.status]}</span></p>
            </div>
            {s.status === 'planned' && <button onClick={() => setStatus(s, 'in_progress')} className="btn-secondary text-xs">Démarrer</button>}
            {s.status === 'in_progress' && <button onClick={() => setStatus(s, 'completed')} className="btn-secondary text-xs">Clôturer</button>}
            <Link href={`/assessment?session=${s.id}`} className="btn-primary text-xs inline-flex items-center gap-1"><PlayCircle size={14} />Évaluer</Link>
            <button onClick={() => remove(s)} className="p-2 text-zinc-400 hover:text-red-400" aria-label={`Supprimer ${s.name}`}><Trash2 size={16} /></button>
          </div>
        ))}
      </div>
    </div>
  )
}
