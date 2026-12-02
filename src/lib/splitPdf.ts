import { PDFDocument, degrees } from 'pdf-lib'
import type { PageMeta } from '@/types'

// Extract a subset of the current working document (by zero-based indices into
// `pages`) as a new, self-contained PDF. Rotations are preserved; blank pages
// are rendered as US Letter blanks to match the editor's visual contract.
export async function extractPages(
  srcDocs: Record<string, ArrayBuffer>,
  pages: PageMeta[],
  indices: number[],
): Promise<Uint8Array> {
  const out = await PDFDocument.create()
  const sources = new Map<string, PDFDocument>()
  for (const [srcId, bytes] of Object.entries(srcDocs)) {
    sources.set(srcId, await PDFDocument.load(bytes.slice(0), { ignoreEncryption: true }))
  }
  for (const i of indices) {
    const meta = pages[i]
    if (!meta) continue
    const src = sources.get(meta.srcId)
    if (src) {
      const [copied] = await out.copyPages(src, [meta.srcIndex])
      const rot = (((copied.getRotation().angle + meta.rotation) % 360) + 360) % 360
      copied.setRotation(degrees(rot))
      out.addPage(copied)
    } else {
      out.addPage([612, 792])
    }
  }
  return out.save()
}

// Parse a human range like "1-3, 5, 7-9" into 0-based page indices. Invalid or
// out-of-range segments are dropped silently; the caller surfaces the final
// count so a user who typed "1000" can see nothing matched.
export function parseRange(input: string, maxPages: number): number[] {
  const seen = new Set<number>()
  for (const part of input.split(/[,;\n]/)) {
    const t = part.trim()
    if (!t) continue
    const m = t.match(/^(\d+)(?:\s*-\s*(\d+))?$/)
    if (!m) continue
    const a = Number(m[1])
    const b = m[2] ? Number(m[2]) : a
    const lo = Math.min(a, b)
    const hi = Math.max(a, b)
    for (let n = lo; n <= hi; n++) {
      if (n >= 1 && n <= maxPages) seen.add(n - 1)
    }
  }
  return [...seen].sort((x, y) => x - y)
}
