import * as pdfjs from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl

export type LoadedDoc = {
  doc: pdfjs.PDFDocumentProxy
  numPages: number
}

const docCache = new Map<string, Promise<LoadedDoc>>()

export class PdfPasswordError extends Error {
  needsPassword: boolean
  incorrect: boolean
  constructor(needsPassword: boolean, incorrect: boolean) {
    super(incorrect ? 'Incorrect PDF password' : 'PDF is password-protected')
    this.name = 'PdfPasswordError'
    this.needsPassword = needsPassword
    this.incorrect = incorrect
  }
}

export type LoadOpts = {
  password?: string
  // Prompt callback: resolves with the user's password, or null to abort. Runs
  // once per wrong-password round (pdfjs retries internally via its own callback,
  // but we surface it as a promise for a React dialog).
  onPassword?: (incorrect: boolean) => Promise<string | null>
}

export function loadDoc(
  srcId: string,
  bytes?: ArrayBuffer,
  opts: LoadOpts = {},
): Promise<LoadedDoc> {
  let cached = docCache.get(srcId)
  if (!cached) {
    if (!bytes) throw new Error(`doc ${srcId} not loaded yet`)
    cached = openWithPassword(bytes, opts)
    docCache.set(srcId, cached)
    // If the open fails, drop the cache slot so the next attempt can retry.
    cached.catch(() => docCache.delete(srcId))
  }
  return cached
}

async function openWithPassword(bytes: ArrayBuffer, opts: LoadOpts): Promise<LoadedDoc> {
  const data = bytes.slice(0)
  let password = opts.password
  for (let round = 0; round < 5; round++) {
    const task = pdfjs.getDocument({ data: data.slice(0), password })
    try {
      const doc = await task.promise
      return { doc, numPages: doc.numPages }
    } catch (err) {
      const e = err as { name?: string; code?: number; message?: string }
      const needs = e?.name === 'PasswordException' || /password/i.test(e?.message ?? '')
      if (!needs) throw err
      if (!opts.onPassword) throw new PdfPasswordError(true, round > 0)
      const next = await opts.onPassword(round > 0 || !!password)
      if (!next) throw new PdfPasswordError(true, false)
      password = next
    }
  }
  throw new PdfPasswordError(true, true)
}

export function clearDocCache() {
  docCache.clear()
}

// Display-space size after user rotation: width/height swap on odd quarter turns.
// rotation param is the USER delta; total = intrinsic + delta, matching export.
async function viewport(
  srcId: string,
  srcIndex: number,
  rotation: number,
  scale: number,
) {
  const { doc } = await loadDoc(srcId)
  const page = await doc.getPage(srcIndex + 1)
  const total = (((page.rotate + rotation) % 360) + 360) % 360
  return { page, vp: page.getViewport({ scale, rotation: total }) }
}

export async function displaySize(
  srcId: string,
  srcIndex: number,
  rotation: number,
): Promise<{ w: number; h: number }> {
  const { vp } = await viewport(srcId, srcIndex, rotation, 1)
  return { w: vp.width, h: vp.height }
}

export async function renderPage(
  srcId: string,
  srcIndex: number,
  rotation: number,
  scale: number,
  canvas: HTMLCanvasElement,
): Promise<void> {
  const { page, vp } = await viewport(srcId, srcIndex, rotation, scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const w = Math.floor(vp.width)
  const h = Math.floor(vp.height)
  // Render offscreen, then blit: pdfjs forbids concurrent renders on one canvas,
  // and fast zoom changes would otherwise throw mid-frame.
  const off = document.createElement('canvas')
  off.width = w
  off.height = h
  const offCtx = off.getContext('2d')
  if (!offCtx) return
  await page.render({ canvasContext: offCtx, viewport: vp, canvas: off }).promise
  canvas.width = w
  canvas.height = h
  ctx.drawImage(off, 0, 0)
}

export async function pageText(srcId: string, srcIndex: number): Promise<string> {
  const { doc } = await loadDoc(srcId)
  const page = await doc.getPage(srcIndex + 1)
  const content = await page.getTextContent()
  return content.items
    .map((item) => ('str' in item ? item.str : ''))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export type Rect = { x: number; y: number; w: number; h: number }
export type MatchHit = { value: string; rects: Rect[] }

// Rects in display space for regex matches on a page; used by the PII scanner.
// pdf.js splits page text into runs at font/kerning boundaries — a phone number
// like "555-123-4567" can arrive as ["555-", "123-4567"] and per-run matching
// would silently miss the split versions. We concatenate all runs into a flat
// string, run the regex globally, then map each match back to per-run rects via
// running offsets. Empty separator is deliberate: several PII patterns (Email,
// SSN, IBAN, IP) disallow whitespace, so any inserted separator would defeat
// the fix for those.
export async function matchRects(
  srcId: string,
  srcIndex: number,
  rotation: number,
  pattern: RegExp,
): Promise<MatchHit[]> {
  const { page, vp } = await viewport(srcId, srcIndex, rotation, 1)
  const content = await page.getTextContent()
  type Run = {
    str: string
    transform: number[]
    width: number
    height: number
    start: number
    end: number
  }
  const runs: Run[] = []
  let flat = ''
  for (const item of content.items) {
    if (!('str' in item)) continue
    const start = flat.length
    flat += item.str
    runs.push({
      str: item.str,
      transform: item.transform,
      width: item.width,
      height: item.height,
      start,
      end: flat.length,
    })
  }
  const hits: MatchHit[] = []
  pattern.lastIndex = 0
  let m: RegExpExecArray | null
  while ((m = pattern.exec(flat))) {
    const mStart = m.index
    const mEnd = mStart + m[0].length
    const rects: Rect[] = []
    for (const run of runs) {
      if (run.end <= mStart) continue
      if (run.start >= mEnd) break
      const localStart = Math.max(mStart, run.start) - run.start
      const localEnd = Math.min(mEnd, run.end) - run.start
      const itemLen = Math.max(run.str.length, 1)
      const frac = localStart / itemLen
      const fracW = (localEnd - localStart) / itemLen
      // Item transform → viewport box; match width approximated by char share.
      const tx = pdfjs.Util.transform(vp.transform, run.transform)
      const x = tx[4] + run.width * frac * vp.scale
      const w = run.width * fracW * vp.scale
      const fontH = Math.hypot(tx[2], tx[3]) || run.height * vp.scale
      const yTop = tx[5] - fontH
      rects.push({ x, y: vp.height - yTop - fontH, w: Math.max(w, 4), h: fontH * 1.2 })
    }
    if (rects.length > 0) hits.push({ value: m[0], rects })
    // Guard against zero-width matches that would loop forever.
    if (m[0].length === 0) pattern.lastIndex++
  }
  return hits
}

export type WidgetInfo = {
  name: string
  fieldType: string
  rect?: [number, number, number, number]
  displayRect?: Rect
  value?: string
  checked?: boolean
  options?: string[]
  multiLine?: boolean
}

type PdfWidgetAnnotation = {
  subtype?: string
  fieldName?: string
  fieldType?: string
  rect?: number[]
  fieldValue?: string | string[]
  buttonValue?: string
  options?: { exportValue?: string; displayValue?: string }[] | string[]
  multiLine?: boolean
}

// pdf.js returns each widget's rect in raw user space. For the editable overlay
// we need the rect in the viewport's display space so it lines up with what the
// user sees after rotation and scale. Scale 1 is what PageView expects — zoom
// is applied outside.
export async function formFields(srcId: string, srcIndex: number, rotation = 0): Promise<WidgetInfo[]> {
  const { page, vp } = await viewport(srcId, srcIndex, rotation, 1)
  const annots = await page.getAnnotations()
  return annots
    .filter((a: PdfWidgetAnnotation) => a.subtype === 'Widget')
    .map((a: PdfWidgetAnnotation) => {
      const r = a.rect ?? [0, 0, 0, 0]
      const [x1, y1, x2, y2] = r
      const [vx1, vy1] = vp.convertToViewportPoint(x1, y1)
      const [vx2, vy2] = vp.convertToViewportPoint(x2, y2)
      const x = Math.min(vx1, vx2)
      const yTop = Math.min(vy1, vy2)
      const w = Math.abs(vx2 - vx1)
      const h = Math.abs(vy2 - vy1)
      // pdf.js viewport is top-origin; the editor's display space is bottom-origin.
      const y = vp.height - yTop - h
      const raw = (a.options ?? []) as unknown as (string | { exportValue?: string; displayValue?: string })[]
      const options = raw.map((o) => (typeof o === 'string' ? o : o.displayValue ?? o.exportValue ?? ''))
      return {
        name: a.fieldName ?? '(unnamed)',
        fieldType: a.fieldType ?? '?',
        rect: r as [number, number, number, number],
        displayRect: { x, y, w, h },
        value: Array.isArray(a.fieldValue) ? a.fieldValue[0] : a.fieldValue,
        checked: a.fieldValue === 'Yes' || a.fieldValue === a.buttonValue,
        options: options.length ? options : undefined,
        multiLine: !!a.multiLine,
      }
    })
}

export async function getOutlineTree(
  srcId: string,
): Promise<{ title: string; pageIndex: number | null; children: unknown[] }[]> {
  const { doc } = await loadDoc(srcId)
  const raw = await doc.getOutline()
  if (!raw?.length) return []
  type RawItem = { title: string; dest?: unknown; items?: RawItem[] }
  const resolve = async (
    items: RawItem[],
  ): Promise<{ title: string; pageIndex: number | null; children: unknown[] }[]> => {
    const out: { title: string; pageIndex: number | null; children: unknown[] }[] = []
    for (const item of items) {
      let pageIndex: number | null = null
      try {
        const dest = typeof item.dest === 'string' ? await doc.getDestination(item.dest) : item.dest
        const d = dest as unknown[] | null | undefined
        if (d && d[0]) pageIndex = await doc.getPageIndex(d[0] as { num: number; gen: number })
      } catch {
        // Unresolvable destinations (remote links, actions) are left null.
      }
      out.push({
        title: item.title || '(untitled)',
        pageIndex,
        children: item.items?.length ? await resolve(item.items) : [],
      })
    }
    return out
  }
  return resolve(raw as RawItem[])
}
