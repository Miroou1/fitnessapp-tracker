// CSV helpers — no dependency needed.
export function toCSV(rows: (string | number)[][]): string {
  return rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\r\n')
}

export function download(filename: string, content: string, mime = 'text/csv') {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = filename; a.click()
  URL.revokeObjectURL(url)
}

export function downloadJSON(obj: any, filename: string) {
  download(filename, JSON.stringify(obj, null, 2), 'application/json')
}
