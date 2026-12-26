// Tiny request/response bus for the password-prompt dialog. Lives outside the
// component file so react-refresh's fast-refresh rule doesn't complain about a
// mixed module exporting both a component and a function.

type Request = {
  incorrect: boolean
  resolve: (password: string | null) => void
}

let pending: Request | null = null
const listeners = new Set<(r: Request | null) => void>()

export function subscribe(fn: (r: Request | null) => void): () => void {
  listeners.add(fn)
  // Prime the subscriber with any in-flight request so a late mount still shows it.
  if (pending) fn(pending)
  return () => {
    listeners.delete(fn)
  }
}

export function resolvePending(password: string | null) {
  if (!pending) return
  pending.resolve(password)
  pending = null
  for (const fn of listeners) fn(null)
}

export function requestPassword(incorrect: boolean): Promise<string | null> {
  return new Promise<string | null>((resolve) => {
    pending = { incorrect, resolve }
    for (const fn of listeners) fn(pending)
  })
}
