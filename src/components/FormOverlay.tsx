import { useEffect, useState } from 'react'
import { formFields, type WidgetInfo } from '@/lib/pdfEngine'
import { useEditor, BLANK_SRC } from '@/store'
import type { PageMeta } from '@/types'

// Live editable overlay for AcroForm widgets on one page. Values are written
// to the store keyed by srcId + field name, so re-opening the same source doc
// anywhere in a merged document stays in sync. Export flattens them in.
//
// Only shown when the active tool is 'select' so it doesn't eat the pointer
// events that draw tools need.

type WidgetMeta = WidgetInfo & { pageId: string; srcId: string }

export function FormOverlay({
  meta,
  pageH,
  scale,
}: {
  meta: PageMeta
  pageH: number
  scale: number
}) {
  const tool = useEditor((s) => s.tool)
  const formValues = useEditor((s) => s.formValues)
  const setFormValue = useEditor((s) => s.setFormValue)
  const [widgets, setWidgets] = useState<WidgetMeta[] | null>(null)

  useEffect(() => {
    if (meta.srcId === BLANK_SRC) {
      setWidgets([])
      return
    }
    let live = true
    formFields(meta.srcId, meta.srcIndex, meta.rotation)
      .then((list) => {
        if (!live) return
        setWidgets(list.map((w) => ({ ...w, pageId: meta.id, srcId: meta.srcId })))
      })
      .catch(() => live && setWidgets([]))
    return () => {
      live = false
    }
  }, [meta.id, meta.srcId, meta.srcIndex, meta.rotation])

  if (!widgets?.length || tool !== 'select') return null

  const valOf = (w: WidgetMeta): string | boolean => {
    const stored = formValues[w.srcId]?.[w.name]
    if (stored !== undefined) return stored
    if (w.fieldType === 'Btn') return w.checked ?? false
    return w.value ?? ''
  }

  return (
    <div className="pointer-events-none absolute inset-0">
      {widgets.map((w, i) => {
        if (!w.displayRect) return null
        const r = w.displayRect
        const style: React.CSSProperties = {
          position: 'absolute',
          left: r.x * scale,
          top: (pageH - r.y - r.h) * scale,
          width: r.w * scale,
          height: r.h * scale,
        }
        const commonProps = {
          'data-field-name': w.name,
          onPointerDown: (e: React.PointerEvent) => e.stopPropagation(),
          onClick: (e: React.MouseEvent) => e.stopPropagation(),
        }
        if (w.fieldType === 'Btn') {
          const checked = !!valOf(w)
          return (
            <label
              key={i}
              {...commonProps}
              style={style}
              className="pointer-events-auto flex items-center justify-center rounded border border-sky-500/70 bg-sky-500/10 hover:bg-sky-500/20"
              title={w.name}
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={(e) => setFormValue(w.srcId, w.name, e.target.checked)}
                className="h-3/4 w-3/4 cursor-pointer accent-sky-500"
              />
            </label>
          )
        }
        if (w.fieldType === 'Ch' && w.options?.length) {
          return (
            <select
              key={i}
              {...commonProps}
              style={{ ...style, fontSize: Math.max(10, r.h * scale * 0.55) }}
              value={String(valOf(w))}
              onChange={(e) => setFormValue(w.srcId, w.name, e.target.value)}
              className="pointer-events-auto rounded border border-sky-500/70 bg-sky-500/10 px-1 text-zinc-900"
              title={w.name}
            >
              <option value=""></option>
              {w.options.map((opt: string) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          )
        }
        // Default: text field (single or multi line).
        const Field = w.multiLine ? 'textarea' : 'input'
        return (
          <Field
            key={i}
            {...commonProps}
            style={{
              ...style,
              fontSize: Math.max(10, r.h * scale * (w.multiLine ? 0.4 : 0.6)),
              lineHeight: 1.1,
              resize: 'none',
            }}
            value={String(valOf(w))}
            onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
              setFormValue(w.srcId, w.name, e.target.value)
            }
            placeholder={w.name}
            className="pointer-events-auto rounded border border-sky-500/70 bg-sky-500/10 px-1 text-zinc-900 outline-none focus:border-sky-400 focus:bg-sky-50"
            title={w.name}
          />
        )
      })}
    </div>
  )
}
