import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Keyboard } from 'lucide-react'

const TOOLS: [string, string][] = [
  ['V', 'Select'],
  ['P', 'Draw / pen'],
  ['H', 'Highlight'],
  ['T', 'Text'],
  ['R', 'Rectangle'],
  ['O', 'Ellipse'],
  ['L', 'Line'],
  ['A', 'Arrow'],
  ['X', 'Redact'],
  ['E', 'Eraser'],
]

const ACTIONS: [string, string][] = [
  ['Ctrl / ⌘ + Z', 'Undo'],
  ['Ctrl / ⌘ + Shift + Z', 'Redo'],
  ['Ctrl / ⌘ + Y', 'Redo'],
  ['Delete / Backspace', 'Delete selection'],
  ['?', 'This help'],
  ['Ctrl / ⌘ + P', 'Print'],
  ['Esc', 'Cancel text input'],
]

export function ShortcutsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-xl border-zinc-800 bg-zinc-950 text-zinc-100">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-zinc-100">
            <Keyboard size={16} className="text-sky-400" /> Keyboard shortcuts
          </DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-xs">
          <div>
            <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
              Tools
            </div>
            {TOOLS.map(([k, label]) => (
              <Row key={k} k={k} label={label} />
            ))}
          </div>
          <div>
            <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
              Actions
            </div>
            {ACTIONS.map(([k, label]) => (
              <Row key={k} k={k} label={label} />
            ))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function Row({ k, label }: { k: string; label: string }) {
  return (
    <div className="flex items-center justify-between border-b border-zinc-900 py-1 last:border-b-0">
      <span className="text-zinc-300">{label}</span>
      <kbd className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-zinc-200">
        {k}
      </kbd>
    </div>
  )
}
