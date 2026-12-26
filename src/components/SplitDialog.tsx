import { useState } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { extractPages, parseRange } from '@/lib/splitPdf'
import { useEditor } from '@/store'
import { Scissors } from 'lucide-react'

export function SplitDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const pages = useEditor((s) => s.pages)
  const srcDocs = useEditor((s) => s.srcDocs)
  const docName = useEditor((s) => s.docName)
  // Key the input to each open so the "1-N" default is recomputed without an
  // effect — avoids react-hooks/set-state-in-effect.
  return open ? (
    <SplitDialogBody
      key={`${pages.length}`}
      pages={pages}
      srcDocs={srcDocs}
      docName={docName}
      onClose={onClose}
    />
  ) : null
}

function SplitDialogBody({
  pages,
  srcDocs,
  docName,
  onClose,
}: {
  pages: ReturnType<typeof useEditor.getState>['pages']
  srcDocs: ReturnType<typeof useEditor.getState>['srcDocs']
  docName: string
  onClose: () => void
}) {
  const [range, setRange] = useState(`1-${pages.length}`)
  const [busy, setBusy] = useState(false)
  const indices = parseRange(range, pages.length)
  const run = async () => {
    if (!indices.length) return
    setBusy(true)
    try {
      const bytes = await extractPages(srcDocs, pages, indices)
      const blob = new Blob([bytes as BlobPart], { type: 'application/pdf' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = (docName || 'document').replace(/\.pdf$/i, '') + `-pages-${indices[0] + 1}-${indices[indices.length - 1] + 1}.pdf`
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 30_000)
      onClose()
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={true} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md border-zinc-800 bg-zinc-950 text-zinc-100">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-zinc-100">
            <Scissors size={16} className="text-sky-400" /> Extract pages
          </DialogTitle>
        </DialogHeader>
        <p className="text-xs text-zinc-400">
          Pull out a subset of pages as a new PDF. Rotations are preserved and annotations are not
          included — use Export for the fully annotated file.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            run()
          }}
          className="mt-3 flex flex-col gap-3"
        >
          <label className="text-xs text-zinc-300">
            Page range
            <Input
              value={range}
              onChange={(e) => setRange(e.target.value)}
              placeholder="e.g. 1-3, 5, 7-9"
              className="mt-1 border-zinc-700 bg-zinc-900 text-zinc-100"
            />
          </label>
          <div className="text-xs text-zinc-500">
            {indices.length} page{indices.length === 1 ? '' : 's'} selected of {pages.length}.
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              className="border-zinc-700 bg-transparent text-zinc-300 hover:bg-zinc-900"
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="bg-sky-600 hover:bg-sky-500"
              disabled={busy || !indices.length}
            >
              {busy ? 'Extracting…' : `Extract ${indices.length}`}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
