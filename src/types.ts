export type Tool =
  | 'select'
  | 'pen'
  | 'highlight'
  | 'text'
  | 'rect'
  | 'ellipse'
  | 'line'
  | 'arrow'
  | 'redact'
  | 'eraser'
  | 'signature'
  | 'image'

export type Point = { x: number; y: number }

// All geometry lives in PDF "display space": points, origin bottom-left,
// after the page's user rotation. Export maps back to raw user space.
export type Annotation =
  | { id: string; kind: 'pen'; points: Point[]; color: string; width: number; opacity: number }
  | { id: string; kind: 'highlight'; points: Point[]; color: string; width: number; opacity: number }
  | { id: string; kind: 'text'; x: number; y: number; w: number; text: string; color: string; fontSize: number }
  | { id: string; kind: 'rect'; x: number; y: number; w: number; h: number; color: string; width: number; fill: boolean }
  | { id: string; kind: 'ellipse'; x: number; y: number; w: number; h: number; color: string; width: number; fill: boolean }
  | { id: string; kind: 'line'; a: Point; b: Point; color: string; width: number }
  | { id: string; kind: 'arrow'; a: Point; b: Point; color: string; width: number }
  | { id: string; kind: 'redact'; x: number; y: number; w: number; h: number }
  | { id: string; kind: 'image'; x: number; y: number; w: number; h: number; dataUrl: string }

export type PageMeta = {
  id: string
  srcId: string
  srcIndex: number
  rotation: number // user delta, clockwise degrees, 0/90/180/270
}

export type Snapshot = {
  pages: PageMeta[]
  annotations: Record<string, Annotation[]>
}

export type PiiHit = {
  pageId: string
  kind: string
  value: string
  // One rect per pdf.js text run the match overlaps — a value split across
  // runs by kerning yields multiple rects and Cover redacts each one.
  rects: { x: number; y: number; w: number; h: number }[]
}

export type FormField = {
  pageId: string
  name: string
  fieldType: string
  // Raw PDF user-space rect [llx, lly, urx, ury] — populated when the widget
  // overlay needs to be drawn; absent in the SidePanel detect-only path.
  rect?: [number, number, number, number]
  // Display-space rect (points, after the page's user rotation). Used by the
  // live form-fill overlay in PageView.
  displayRect?: { x: number; y: number; w: number; h: number }
  value?: string
  checked?: boolean
  options?: string[]
  multiLine?: boolean
}

export type FormValueMap = Record<string, string | boolean>

export type OutlineNode = {
  title: string
  pageIndex: number | null
  children: OutlineNode[]
}

export const uid = () => Math.random().toString(36).slice(2, 10)
