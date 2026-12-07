import { renderPage } from './pdfEngine'
import type { PageMeta } from '@/types'
import { BLANK_SRC } from '@/store'

// Browser-native print that uses the same raster pipeline as the on-screen
// view: pdfjs renders each page to a canvas, we serialize to JPEG, open a
// print window, and trigger window.print(). Keeping the pipeline in-browser
// means the printed output matches what the user sees — rotations and all —
// without re-flattening through pdf-lib.
export async function printPdf(pages: PageMeta[], docName: string): Promise<void> {
  if (!pages.length) return
  const imgs: string[] = []
  for (const meta of pages) {
    const canvas = document.createElement('canvas')
    if (meta.srcId === BLANK_SRC) {
      canvas.width = 612
      canvas.height = 792
      const ctx = canvas.getContext('2d')
      if (ctx) {
        ctx.fillStyle = '#fff'
        ctx.fillRect(0, 0, canvas.width, canvas.height)
      }
    } else {
      // 2x scale keeps print crisp without blowing out memory on long docs.
      await renderPage(meta.srcId, meta.srcIndex, meta.rotation, 2, canvas)
    }
    imgs.push(canvas.toDataURL('image/jpeg', 0.92))
  }
  const win = window.open('', '_blank', 'width=900,height=1100')
  if (!win) throw new Error('Popup blocked — allow popups to print.')
  const title = (docName || 'document').replace(/</g, '&lt;')
  const html =
    `<!doctype html><html><head><title>${title}</title><style>
      @page { margin: 0 }
      html, body { margin: 0; padding: 0; background: #fff }
      img { display: block; width: 100%; page-break-after: always; break-after: page }
      img:last-child { page-break-after: auto; break-after: auto }
    </style></head><body>` +
    imgs.map((src) => `<img src="${src}" />`).join('') +
    `</body></html>`
  win.document.open()
  win.document.write(html)
  win.document.close()
  // Images are data URLs so they load synchronously, but give the renderer one
  // frame to paint before firing the print dialog.
  await new Promise<void>((res) => {
    const start = Date.now()
    const check = () => {
      const list = Array.from(win.document.images)
      if ((list.length === imgs.length && list.every((i) => i.complete)) || Date.now() - start > 4000) {
        res()
      } else setTimeout(check, 80)
    }
    check()
  })
  win.focus()
  win.print()
}
