'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { getParticipants, addParticipant, updateParticipant, deleteParticipant } from '@/lib/db'
import { UserPlus, Pencil, Trash2, ChevronRight } from 'lucide-react'

type P = { id: string; name: string; age: number; height: number; weight: number; createdAt: Date }

const EMPTY = { name: '', age: '', height: '', weight: '' }

export default function ParticipantsPage() {
  const [list, setList] = useState<P[]>([])
  const [form, setForm] = useState(EMPTY)
  const [editing, setEditing] = useState<P | null>(null)
  const [error, setError] = useState('')

  const load = () => getParticipants().then(r => setList(r as P[]))
  useEffect(() => { load() }, [])

  async function save() {
    const { name, age, height, weight } = form
    if (!name.trim()) return setError('Le nom est requis.')
    const ageN = parseInt(age), hN = parseInt(height), wN = parseFloat(weight)
    if (!ageN || ageN < 5 || ageN > 100) return setError('Âge invalide (5–100).')
    if (!hN || hN < 100 || hN > 250) return setError('Taille invalide (100–250 cm).')
    if (!wN || wN < 20 || wN > 300) return setError('Poids invalide (20–300 kg).')
    if (editing) {
      await updateParticipant({ ...editing, name: name.trim(), age: ageN, height: hN, weight: wN })
    } else {
      await addParticipant(name.trim(), ageN, hN, wN)
    }
    setForm(EMPTY); setEditing(null); setError(''); load()
  }

  async function remove(p: P) {
    if (!confirm(`Supprimer ${p.name} et tous ses résultats ?`)) return
    await deleteParticipant(p.id); load()
  }

  return (
    <div className="p-6 md:p-10 max-w-5xl mx-auto">
      <h1 className="text-3xl font-extrabold tracking-tight mb-1">Participants</h1>
      <p className="text-zinc-500 mb-8">{list.length} inscrit(s)</p>

      <div className="card mb-8">
        <h2 className="flex items-center gap-2 text-lg font-bold mb-4">
          <UserPlus size={18} className="text-[#ccff00]" />
          {editing ? `Modifier ${editing.name}` : 'Ajouter un participant'}
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <input className="bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2.5 text-sm col-span-2 md:col-span-1" placeholder="Nom complet" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
          <input className="bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2.5 text-sm" type="number" placeholder="Âge" value={form.age} onChange={e => setForm({ ...form, age: e.target.value })} />
          <input className="bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2.5 text-sm" type="number" placeholder="Taille (cm)" value={form.height} onChange={e => setForm({ ...form, height: e.target.value })} />
          <input className="bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2.5 text-sm" type="number" placeholder="Poids (kg)" value={form.weight} onChange={e => setForm({ ...form, weight: e.target.value })} />
        </div>
        {error && <p className="text-red-400 text-sm mt-2">{error}</p>}
        <div className="flex gap-3 mt-4">
          <button className="btn-primary text-sm" onClick={save}>{editing ? 'Enregistrer' : 'Ajouter'}</button>
          {editing && <button className="btn-secondary text-sm" onClick={() => { setEditing(null); setForm(EMPTY); setError('') }}>Annuler</button>}
        </div>
      </div>

      <div className="card divide-y divide-zinc-800">
        {list.length === 0 && <p className="text-zinc-500 py-6 text-center">Aucun participant. Ajoutez-en un ci-dessus.</p>}
        {list.map(p => (
          <div key={p.id} className="flex items-center gap-3 py-3">
            <div className="w-9 h-9 rounded-full bg-zinc-800 flex items-center justify-center font-bold text-sm text-[#ccff00] shrink-0">
              {p.name.slice(0, 2).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium truncate">{p.name}</p>
              <p className="text-xs text-zinc-500">{p.age} ans · {p.height} cm · {p.weight} kg</p>
            </div>
            <button onClick={() => { setEditing(p); setForm({ name: p.name, age: String(p.age), height: String(p.height), weight: String(p.weight) }) }} className="p-2 text-zinc-400 hover:text-white" aria-label={`Modifier ${p.name}`}><Pencil size={16} /></button>
            <button onClick={() => remove(p)} className="p-2 text-zinc-400 hover:text-red-400" aria-label={`Supprimer ${p.name}`}><Trash2 size={16} /></button>
            <Link href={`/participants/${p.id}`} className="p-2 text-zinc-400 hover:text-[#ccff00]" aria-label={`Profil de ${p.name}`}><ChevronRight size={16} /></Link>
          </div>
        ))}
      </div>
    </div>
  )
}
