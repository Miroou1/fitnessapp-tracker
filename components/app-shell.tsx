'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { initDB } from '@/lib/db'
import { LayoutDashboard, Users, ClipboardList, PlayCircle, Trophy, BarChart3, FileDown, Settings, Menu, X } from 'lucide-react'

const NAV = [
  { href: '/', label: 'Tableau de bord', icon: LayoutDashboard },
  { href: '/participants', label: 'Participants', icon: Users },
  { href: '/sessions', label: 'Évaluations', icon: ClipboardList },
  { href: '/assessment', label: 'Séance en direct', icon: PlayCircle },
  { href: '/leaderboard', label: 'Leaderboard', icon: Trophy },
  { href: '/analytics', label: 'Analytics', icon: BarChart3 },
  { href: '/reports', label: 'Rapports', icon: FileDown },
  { href: '/settings', label: 'Paramètres', icon: Settings },
]

export default function AppShell({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false)
  const [open, setOpen] = useState(false)
  const [offline, setOffline] = useState(false)
  const path = usePathname()

  useEffect(() => { initDB().then(() => setReady(true)) }, [])
  useEffect(() => { setOpen(false) }, [path])
  useEffect(() => {
    // SW : cache des assets statiques pour l'utilisation hors ligne. Aucune donnée
    // utilisateur ne passe par le réseau, donc rien de sensible n'est mis en cache.
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {})
    const on = () => setOffline(false)
    const off = () => setOffline(true)
    setOffline(!navigator.onLine)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off) }
  }, [])

  if (!ready) {
    return <div className="min-h-screen bg-black text-white flex items-center justify-center text-zinc-500">Initialisation de la base locale…</div>
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row app-noise">
      {/* Mobile top bar */}
      <header className="md:hidden sticky top-0 z-40 flex items-center justify-between bg-zinc-950/95 border-b border-zinc-800 px-4 py-3">
        <Link href="/" className="text-lg font-extrabold tracking-tight text-[#ccff00]">FITRANK</Link>
        <button onClick={() => setOpen(!open)} aria-label="Menu" className="p-2 -mr-2">
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </header>

      {/* Sidebar */}
      <nav className={`fixed md:sticky top-0 z-50 h-screen md:h-auto w-64 shrink-0 bg-zinc-950 border-r border-zinc-800 p-5 overflow-y-auto transition-transform md:transition-none ${open ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`} aria-label="Navigation principale">
        <div className="flex items-center justify-between mb-8">
          <Link href="/" className="text-2xl font-extrabold tracking-tight text-[#ccff00]">FITRANK</Link>
          <button onClick={() => setOpen(false)} aria-label="Fermer" className="md:hidden p-1"><X size={20} /></button>
        </div>
        <ul className="space-y-1">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = href === '/' ? path === '/' : path.startsWith(href)
            return (
              <li key={href}>
                <Link href={href} className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition ${active ? 'bg-[#ccff00] text-black font-semibold' : 'text-zinc-400 hover:bg-zinc-900 hover:text-white'}`}>
                  <Icon size={18} />
                  {label}
                </Link>
              </li>
            )
          })}
        </ul>
        <p className="mt-10 text-xs text-zinc-600 leading-relaxed">Données 100% locales.<br />Aucune transmission externe.</p>
      </nav>

      {/* Backdrop for mobile nav */}
      {open && <div className="fixed inset-0 z-40 bg-black/60 md:hidden" onClick={() => setOpen(false)} />}

      <main className="flex-1 min-w-0">
        {offline && (
          <div className="bg-zinc-900 border-b border-zinc-800 px-4 py-2 text-xs text-zinc-400 text-center">
            Hors ligne — l'application continue de fonctionner, vos données restent sur cet appareil.
          </div>
        )}
        {children}
      </main>
    </div>
  )
}
