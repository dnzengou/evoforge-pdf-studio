import { getOutlineTree } from './pdfEngine'
import type { OutlineNode, PageMeta } from '@/types'

// Resolve a source-doc outline to indices into the current working page list.
// A bookmark can target a page that was deleted in the editor; those are left
// as null and the UI renders them unclickable.
export async function buildOutline(
  srcDocs: Record<string, ArrayBuffer>,
  pages: PageMeta[],
): Promise<OutlineNode[]> {
  const srcIds = [...new Set(pages.map((p) => p.srcId).filter((id) => id !== '__blank__'))]
  const all: OutlineNode[] = []
  for (const srcId of srcIds) {
    if (!srcDocs[srcId]) continue
    try {
      const raw = await getOutlineTree(srcId)
      const mapped = mapToWorking(raw, srcId, pages)
      if (srcIds.length > 1) {
        all.push({
          title: `Source ${srcId === 'main' ? '(main)' : srcId.slice(0, 6)}`,
          pageIndex: null,
          children: mapped,
        })
      } else {
        all.push(...mapped)
      }
    } catch {
      // No outline or unreadable — skip quietly.
    }
  }
  return all
}

type RawNode = { title: string; pageIndex: number | null; children: unknown[] }

function mapToWorking(nodes: RawNode[], srcId: string, pages: PageMeta[]): OutlineNode[] {
  return nodes.map((n) => {
    let workingIndex: number | null = null
    if (n.pageIndex !== null) {
      // Find the first working page whose src matches this bookmark.
      const found = pages.findIndex((p) => p.srcId === srcId && p.srcIndex === n.pageIndex)
      if (found >= 0) workingIndex = found
    }
    return {
      title: n.title,
      pageIndex: workingIndex,
      children: mapToWorking(n.children as RawNode[], srcId, pages),
    }
  })
}
