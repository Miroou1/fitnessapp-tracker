'use client'

import { useEffect, useRef, useState } from 'react'
import { exportBackup, importBackup, getAllSettings, deleteSetting } from '@/lib/db'
import { loadExerciseConfig, loadScoring, saveExerciseConfig, DEFAULT_EXERCISES, DEFAULT_SCORING, Exercise } from '@/lib/exercises'
import { download, downloadJSON } from '@/lib/csv'
import { ShieldCheck, Download, Upload, Database, Trash2, Plus } from 'lucide-react'

type Backup = { app: string; formatVersion: number; exportDate: string; participants: unknown[]; sessions: unknown[]; results: unknown[]; settings?: unknown[] }

export default function SettingsPage() {
  const [exercises, setExercises] = useState<Exercise[]>([])
  const [scoring, setScoring] = useState(DEFAULT_SCORING)
  const [weightErr, setWeightErr] = useState('')
  const [sound, setSound] = useState(false)
  const [savedMsg, setSavedMsg] = useState('')
  const [storageInfo, setStorageInfo] = useState('')
  const [pending, setPending] = useState<Backup | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    (async () => {
      setExercises(await loadExerciseConfig())
      setScoring(await loadScoring())
      const s = localStorage.getItem('fitrank-prefs')
      if (s) setSound(JSON.parse(s).sound ?? false)
      if (navigator.storage?.estimate) {
        const { usage, quota } = await navigator.storage.estimate()
        setStorageInfo(`${((usage ?? 0) / 1024 / 1024).toFixed(2)} Mo utilisés sur ~${((quota ?? 0) / 1024 / 1024).toFixed(0)} Mo disponibles`)
      }
    })()
  }, [])

  const weightsSum = exercises.filter(e => e.enabled).reduce((a, e) => a + e.weight, 0)

  function updateEx(i: number, patch: Partial<Exercise>) {
    setExercises(prev => prev.map((e, j) => j === i ? { ...e, ...patch } : e))
  }

  function addCustom() {
    setExercises(prev => [...prev, {
      id: `custom_${Date.now().toString(36)}`, name: 'Nouvel exercice', description: '', instructions: '',
      unit: 'reps', kind: 'reps', lowerIsBetter: false, durationSec: 60, enabled: true, weight: 0,
    }])
  }

  async function saveConfig() {
    const active = exercises.filter(e => e.enabled)
    if (weightsSum !== 100) return setWeightErr(`Les pondérations doivent totaliser 100 % (actuellement ${weightsSum} %).`)
    setWeightErr('')
    // custom exercises with no anchors get neutral anchors
    const finalScoring = { ...scoring }
    for (const e of active) if (!finalScoring[e.id]) finalScoring[e.id] = { at50: 10, at90: 30 }
    await saveExerciseConfig(exercises, finalScoring)
    setSavedMsg('Configuration enregistrée.')
    setTimeout(() => setSavedMsg(''), 3000)
  }

  function toggleSound() {
    setSound(prev => { localStorage.setItem('fitrank-prefs', JSON.stringify({ sound: !prev })); return !prev })
  }

  function beep() {
    if (!sound) return
    try {
      const ctx = new AudioContext()
      const o = ctx.createOscillator(); const g = ctx.createGain()
      o.frequency.value = 880; g.gain.value = 0.2
      o.connect(g); g.connect(ctx.destination)
      o.start(); o.stop(ctx.currentTime + 0.3)
    } catch { /* audio indisponible */ }
  }

  async function doExport() {
    downloadJSON(await exportBackup(), `fitrank-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`)
  }

  function readFile() { fileRef.current?.click() }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    if (!f) return
    try {
      const parsed = JSON.parse(await f.text())
      if (parsed.app !== 'FITRANK' || parsed.formatVersion !== 1) {
        alert('Fichier invalide : ce n\'est pas une sauvegarde FITRANK (format v1).'); return
      }
      setPending(parsed)
    } catch { alert('Fichier illisible ou corrompu.') }
    e.target.value = ''
  }

  async function applyImport(mode: 'merge' | 'replace') {
    if (mode === 'replace') {
      // recovery backup before any destructive import
      downloadJSON(await exportBackup(), `fitrank-recuperation-avant-import-${new Date().toISOString().slice(0, 10)}.json`)
      if (!confirm('Un fichier de récupération vient d\'être téléchargé. Remplacer TOUTES les données locales par la sauvegarde importée ?')) return
    }
    await importBackup(pending, mode)
    setPending(null)
    alert(mode === 'merge' ? 'Sauvegarde fusionnée.' : 'Données remplacées.')
  }

  async function wipeAll() {
    if (!confirm('Effacer TOUTES les données locales (participants, sessions, résultats, configuration) ? Action irréversible.')) return
    await Promise.all((await getAllSettings()).map(s => deleteSetting(s.key)))
    location.reload()
  }

  return (
    <div className="p-6 md:p-10 max-w-4xl mx-auto">
      <h1 className="text-3xl font-extrabold tracking-tight mb-1">Paramètres</h1>
      <p className="text-zinc-500 mb-8">Préférences, exercices, scoring et données locales.</p>

      <div className="card mb-6">
        <h2 className="flex items-center gap-2 font-bold mb-3"><ShieldCheck size={18} className="text-[#ccff00]" />Confidentialité</h2>
        <p className="text-sm text-zinc-300">Vos données restent exclusivement sur cet appareil. Aucun compte, aucune base de données distante et aucune synchronisation cloud ne sont utilisées.</p>
        <p className="text-xs text-zinc-500 mt-3">Pensez à exporter une sauvegarde JSON régulièrement — le stockage du navigateur peut être effacé si vous videz ses données de site.</p>
      </div>

      <div className="card mb-6">
        <h2 className="font-bold mb-3">Préférences</h2>
        <label className="flex items-center justify-between gap-4 text-sm py-2">
          <span>Bip sonore du chronomètre</span>
          <button onClick={() => { toggleSound(); beep() }} className={`w-12 h-6 rounded-full transition ${sound ? 'bg-[#ccff00]' : 'bg-zinc-700'}`} aria-pressed={sound}>
            <span className={`block w-5 h-5 rounded-full bg-black transition-transform ${sound ? 'translate-x-6' : 'translate-x-0.5'}`} />
          </button>
        </label>
        <p className="text-xs text-zinc-500">Interface en français. La version anglaise (optionnelle) n'est pas activée.</p>
      </div>

      <div className="card mb-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold">Exercices & scoring</h2>
          <button onClick={addCustom} className="btn-secondary text-xs inline-flex items-center gap-1"><Plus size={14} />Exercice personnalisé</button>
        </div>
        <div className="space-y-3">
          {exercises.map((ex, i) => (
            <div key={ex.id} className="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
              <div className="flex items-center gap-3 flex-wrap">
                <input className="bg-zinc-800 border border-zinc-800 rounded px-2 py-1.5 text-sm font-medium min-w-40" value={ex.name} onChange={e => updateEx(i, { name: e.target.value })} />
                <input className="bg-zinc-800 rounded px-2 py-1.5 text-sm w-16" value={ex.unit} onChange={e => updateEx(i, { unit: e.target.value })} aria-label="Unité" />
                <label className="flex items-center gap-1.5 text-xs text-zinc-400"><input type="checkbox" checked={ex.enabled} onChange={e => updateEx(i, { enabled: e.target.checked })} className="accent-[#ccff00]" />Actif</label>
                <div className="flex items-center gap-1.5 text-xs text-zinc-400 ml-auto">
                  Poids %
                  <input type="number" min={0} max={100} className="w-16 bg-zinc-800 rounded px-2 py-1 text-sm" value={ex.weight} onChange={e => updateEx(i, { weight: Math.max(0, Number(e.target.value)) })} />
                </div>
                {!ex.id.startsWith('sprint') && !DEFAULT_EXERCISES.some(d => d.id === ex.id) && (
                  <button onClick={() => setExercises(prev => prev.filter((_, j) => j !== i))} className="text-zinc-500 hover:text-red-400" aria-label="Supprimer"><Trash2 size={16} /></button>
                )}
              </div>
              <div className="flex items-center gap-4 mt-3 text-xs text-zinc-400 flex-wrap">
                <span>Score 50 ↔ <input type="number" step="any" className="w-20 bg-zinc-800 rounded px-2 py-1" value={scoring[ex.id]?.at50 ?? ''} onChange={e => setScoring(s => ({ ...s, [ex.id]: { ...s[ex.id], at50: Number(e.target.value) } }))} /></span>
                <span>Score 90 ↔ <input type="number" step="any" className="w-20 bg-zinc-800 rounded px-2 py-1" value={scoring[ex.id]?.at90 ?? ''} onChange={e => setScoring(s => ({ ...s, [ex.id]: { ...s[ex.id], at90: Number(e.target.value) } }))} /></span>
                <label className="flex items-center gap-1.5"><input type="checkbox" checked={ex.lowerIsBetter} onChange={e => updateEx(i, { lowerIsBetter: e.target.checked })} className="accent-[#ccff00]" />Temps le plus court = meilleur</label>
              </div>
            </div>
          ))}
        </div>
        {weightErr && <p className="text-red-400 text-sm mt-3">{weightErr}</p>}
        <div className="flex items-center gap-4 mt-4">
          <span className={`text-sm font-semibold ${weightsSum === 100 ? 'text-green-400' : 'text-orange-400'}`}>Total pondérations : {weightsSum} %</span>
          <button className="btn-primary text-sm ml-auto" onClick={saveConfig}>Enregistrer</button>
        </div>
        {savedMsg && <p className="text-green-400 text-sm mt-2">{savedMsg}</p>}
        <p className="text-xs text-zinc-500 mt-3">Modifier la configuration ne supprime jamais les résultats historiques — ils conservent leur score d'origine au recalcul.</p>
      </div>

      <div className="card mb-6">
        <h2 className="font-bold mb-3">Sauvegarde & restauration</h2>
        <div className="flex flex-wrap gap-3">
          <button onClick={doExport} className="btn-primary text-sm inline-flex items-center gap-2"><Download size={16} />Exporter une sauvegarde complète</button>
          <button onClick={readFile} className="btn-secondary text-sm inline-flex items-center gap-2"><Upload size={16} />Importer une sauvegarde</button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={onFile} />
        </div>
        {pending && (
          <div className="mt-4 border border-[#ccff00]/40 bg-[#ccff00]/5 rounded-lg p-4">
            <p className="text-sm font-semibold mb-1">Sauvegarde à importer (du {new Date(pending.exportDate).toLocaleString('fr-FR')})</p>
            <p className="text-xs text-zinc-400 mb-3">{(pending.participants ?? []).length} participants · {(pending.sessions ?? []).length} sessions · {(pending.results ?? []).length} résultats</p>
            <div className="flex gap-3">
              <button onClick={() => applyImport('merge')} className="btn-primary text-sm">Fusionner (conserver l'existant)</button>
              <button onClick={() => applyImport('replace')} className="btn-secondary text-sm">Remplacer tout</button>
              <button onClick={() => setPending(null)} className="btn-secondary text-sm">Annuler</button>
            </div>
          </div>
        )}
        <p className="text-xs text-zinc-500 mt-3">Avant tout remplacement complet, un fichier de récupération est automatiquement téléchargé.</p>
      </div>

      <div className="card mb-6">
        <h2 className="flex items-center gap-2 font-bold mb-3"><Database size={18} className="text-[#ccff00]" />Stockage local</h2>
        <p className="text-sm text-zinc-300">{storageInfo || '—'}</p>
        <p className="text-xs text-zinc-500 mt-1">IndexedDB du navigateur. Les données sont réinitialisées si vous effacez les données de site — d'où l'importance des sauvegardes JSON.</p>
      </div>

      <div className="card">
        <h2 className="font-bold mb-2">Version</h2>
        <p className="text-sm text-zinc-400">FITRANK 1.0.0 · 100% local-first · aucune transmission de données</p>
        <button onClick={wipeAll} className="btn-secondary text-sm text-red-400 mt-4 inline-flex items-center gap-2"><Trash2 size={16} />Effacer toutes les données</button>
      </div>
    </div>
  )
}
