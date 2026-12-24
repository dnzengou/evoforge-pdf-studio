import { useEffect, useRef, useState } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Lock } from 'lucide-react'
import { resolvePending, subscribe } from '@/lib/passwordBus'

type Req = { incorrect: boolean } | null

export function PasswordDialogHost() {
  const [req, setReq] = useState<Req>(null)
  const [value, setValue] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(
    () =>
      subscribe((r) => {
        setReq(r ? { incorrect: r.incorrect } : null)
        setValue('')
      }),
    [],
  )

  useEffect(() => {
    if (req) setTimeout(() => inputRef.current?.focus(), 50)
  }, [req])

  const close = (pw: string | null) => {
    resolvePending(pw)
    setReq(null)
    setValue('')
  }

  return (
    <Dialog open={!!req} onOpenChange={(o) => !o && close(null)}>
      <DialogContent className="max-w-sm border-zinc-800 bg-zinc-950 text-zinc-100">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-zinc-100">
            <Lock size={16} className="text-amber-400" /> Password-protected PDF
          </DialogTitle>
        </DialogHeader>
        <p className="text-xs text-zinc-400">
          This document is encrypted. Enter the password to unlock it — your password stays in
          this tab and is never uploaded.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            close(value)
          }}
          className="mt-2 flex flex-col gap-3"
        >
          <Input
            ref={inputRef}
            type="password"
            autoComplete="off"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="Password"
            className="border-zinc-700 bg-zinc-900 text-zinc-100"
          />
          {req?.incorrect && (
            <p className="text-xs text-rose-400">Incorrect password. Try again.</p>
          )}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              className="border-zinc-700 bg-transparent text-zinc-300 hover:bg-zinc-900"
              onClick={() => close(null)}
            >
              Cancel
            </Button>
            <Button type="submit" className="bg-sky-600 hover:bg-sky-500">
              Unlock
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
