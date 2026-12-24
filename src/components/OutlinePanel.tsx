import { useEffect, useState } from 'react'
import { buildOutline } from '@/lib/outline'
import { useEditor } from '@/store'
import type { OutlineNode } from '@/types'
import { gotoPage } from './EditorArea'
import { ChevronRight, Bookmark } from 'lucide-react'

export function OutlinePanel() {
  const pages = useEditor((s) => s.pages)
  const srcDocs = useEditor((s) => s.srcDocs)
  const [nodes, setNodes] = useState<OutlineNode[] | null>(null)

  useEffect(() => {
    let live = true
    // Don't clear nodes synchronously — would re-render the parent via a
    // setState-in-effect. The prior outline shows for one frame before the
    // next resolves, which is fine UX.
    buildOutline(srcDocs, pages)
      .then((n) => live && setNodes(n))
      .catch(() => live && setNodes([]))
    return () => {
      live = false
    }
  }, [srcDocs, pages])

  if (nodes === null) {
    return <p className="p-3 text-xs text-zinc-500">Reading outline…</p>
  }
  if (!nodes.length) {
    return (
      <div className="p-3 text-xs leading-relaxed text-zinc-500">
        <Bookmark size={14} className="mb-1 text-zinc-600" />
        This PDF has no embedded bookmarks. Many single-document PDFs don't ship an outline — use
        the thumbnails or search to navigate.
      </div>
    )
  }
  return (
    <div className="space-y-0.5 p-2">
      {nodes.map((n, i) => (
        <OutlineRow key={i} node={n} depth={0} />
      ))}
    </div>
  )
}

function OutlineRow({ node, depth }: { node: OutlineNode; depth: number }) {
  const [open, setOpen] = useState(depth < 1)
  const hasChildren = node.children.length > 0
  return (
    <div>
      <div
        className="flex items-center gap-1 rounded px-1 py-0.5 text-xs hover:bg-zinc-900"
        style={{ paddingLeft: depth * 10 + 4 }}
      >
        {hasChildren ? (
          <button
            onClick={() => setOpen((o) => !o)}
            className="flex h-4 w-4 items-center justify-center text-zinc-500 hover:text-zinc-100"
          >
            <ChevronRight
              size={12}
              style={{ transform: open ? 'rotate(90deg)' : 'none', transition: 'transform 0.1s' }}
            />
          </button>
        ) : (
          <span className="w-4" />
        )}
        <button
          disabled={node.pageIndex === null}
          onClick={() => node.pageIndex !== null && gotoPage(node.pageIndex)}
          className="flex-1 truncate text-left text-zinc-300 hover:text-sky-300 disabled:cursor-default disabled:text-zinc-500 disabled:hover:text-zinc-500"
          title={node.title}
        >
          {node.title}
        </button>
        {node.pageIndex !== null && (
          <span className="text-[10px] text-zinc-500">p.{node.pageIndex + 1}</span>
        )}
      </div>
      {hasChildren && open && (
        <div>
          {node.children.map((c, i) => (
            <OutlineRow key={i} node={c} depth={depth + 1} />
          ))}
        </div>
      )}
    </div>
  )
}
