import type { DBSchema, IDBPDatabase } from 'idb';
import { openDB } from 'idb';

export interface FitRankDB extends DBSchema {
  participants: { key: string; value: { id: string; name: string; age: number; height: number; weight: number; createdAt: Date }; indexes: { createdAt: Date } };
  sessions: { key: string; value: { id: string; name: string; date: Date; status: 'planned' | 'in_progress' | 'completed'; exercises: string[] }; indexes: { date: Date } };
  results: { key: string; value: { id: string; sessionId: string; participantId: string; exerciseId: string; value: number; rpe: number; condition: string; safetyFlags: string[]; recoveryHr?: number; hr1?: number; hr2?: number; notes?: string; timestamp: Date }; indexes: { sessionId: string; participantId: string } };
  settings: { key: string; value: { key: string; value: any } };
}

let db: IDBPDatabase<FitRankDB>;

export async function initDB() {
  if (db) return db;
  db = await openDB<FitRankDB>('fitrank', 1, {
    upgrade(db) {
      if (!db.objectStoreNames.contains('participants')) {
        const ps = db.createObjectStore('participants', { keyPath: 'id' });
        ps.createIndex('createdAt', 'createdAt');
      }
      if (!db.objectStoreNames.contains('sessions')) {
        const ss = db.createObjectStore('sessions', { keyPath: 'id' });
        ss.createIndex('date', 'date');
      }
      if (!db.objectStoreNames.contains('results')) {
        const rs = db.createObjectStore('results', { keyPath: 'id' });
        rs.createIndex('sessionId', 'sessionId');
        rs.createIndex('participantId', 'participantId');
      }
      if (!db.objectStoreNames.contains('settings')) {
        db.createObjectStore('settings', { keyPath: 'key' });
      }
    },
  });
  return db;
}

export async function getDB() {
  if (!db) await initDB();
  return db;
}

const uid = () => crypto.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2);

// ---- Participants ----
export async function addParticipant(name: string, age: number, height: number, weight: number) {
  const db = await getDB();
  const id = uid();
  await db.add('participants', { id, name, age, height, weight, createdAt: new Date() });
  return id;
}
export async function updateParticipant(p: FitRankDB['participants']['value']) {
  const db = await getDB();
  await db.put('participants', p);
}
export async function deleteParticipant(id: string) {
  const db = await getDB();
  const tx = db.transaction(['participants', 'results'], 'readwrite');
  await tx.objectStore('participants').delete(id);
  const rs = tx.objectStore('results');
  for (const r of await rs.getAll()) if (r.participantId === id) await rs.delete(r.id);
  await tx.done;
}
export async function getParticipants() {
  const db = await getDB();
  return db.getAll('participants');
}
export async function getParticipant(id: string) {
  const db = await getDB();
  return db.get('participants', id);
}

// ---- Sessions ----
export async function addSession(name: string, exercises: string[]) {
  const db = await getDB();
  const id = uid();
  await db.add('sessions', { id, name, date: new Date(), status: 'planned', exercises });
  return id;
}
export async function updateSession(s: FitRankDB['sessions']['value']) {
  const db = await getDB();
  await db.put('sessions', s);
}
export async function deleteSession(id: string) {
  const db = await getDB();
  const tx = db.transaction(['sessions', 'results'], 'readwrite');
  await tx.objectStore('sessions').delete(id);
  const rs = tx.objectStore('results');
  for (const r of await rs.getAll()) if (r.sessionId === id) await rs.delete(r.id);
  await tx.done;
}
export async function getSessions() {
  const db = await getDB();
  return db.getAll('sessions');
}
export async function getSession(id: string) {
  const db = await getDB();
  return db.get('sessions', id);
}

// ---- Results (performance + condition in one record, stored per completed exercise) ----
export async function addResult(r: Omit<FitRankDB['results']['value'], 'id' | 'timestamp'>) {
  const db = await getDB();
  // one record per (session, participant, exercise): replace an earlier entry
  const existing = await db.getAllFromIndex('results', 'sessionId', r.sessionId);
  const prev = existing.find(x => x.participantId === r.participantId && x.exerciseId === r.exerciseId);
  if (prev) await db.delete('results', prev.id);
  const id = uid();
  await db.put('results', { ...r, id, timestamp: new Date() });
  return id;
}
export async function getSessionResults(sessionId: string) {
  const db = await getDB();
  return db.getAllFromIndex('results', 'sessionId', sessionId);
}
export async function getParticipantResults(participantId: string) {
  const db = await getDB();
  return db.getAllFromIndex('results', 'participantId', participantId);
}

// ---- Settings (preferences, exercise config, scoring, active assessment state) ----
export async function getSetting<T>(key: string): Promise<T | undefined> {
  const db = await getDB();
  const row = await db.get('settings', key);
  return row?.value as T | undefined;
}
export async function setSetting(key: string, value: any) {
  const db = await getDB();
  await db.put('settings', { key, value });
}
export async function getAllSettings() {
  const db = await getDB();
  return db.getAll('settings');
}
export async function deleteSetting(key: string) {
  const db = await getDB();
  await db.delete('settings', key);
}

// ---- Backup / restore ----
export async function exportBackup() {
  const db = await getDB();
  return {
    app: 'FITRANK', formatVersion: 1, appVersion: '1.0.0',
    exportDate: new Date().toISOString(),
    participants: await db.getAll('participants'),
    sessions: await db.getAll('sessions'),
    results: await db.getAll('results'),
    settings: await db.getAll('settings'),
  };
}

// mode 'merge' adds/updates by id; 'replace' wipes everything first (caller makes the recovery backup)
export async function importBackup(backup: any, mode: 'merge' | 'replace' = 'merge') {
  const db = await getDB();
  if (mode === 'replace') {
    await db.clear('participants'); await db.clear('sessions'); await db.clear('results'); await db.clear('settings');
  }
  const tx = db.transaction(['participants', 'sessions', 'results', 'settings'], 'readwrite');
  for (const p of backup.participants ?? []) await tx.objectStore('participants').put(p);
  for (const s of backup.sessions ?? []) await tx.objectStore('sessions').put(s);
  for (const r of backup.results ?? []) await tx.objectStore('results').put(r);
  for (const s of backup.settings ?? []) await tx.objectStore('settings').put(s);
  await tx.done;
}
