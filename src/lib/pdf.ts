import { formatDate, formatPercent, formatQuantity, paperFor } from './format'
import { lineAmount, totals } from './invoice'
import { formatMoney } from './money'
import type { BusinessProfile, Invoice } from './types'

/**
 * Builds a real PDF file for an invoice with pdf-lib, entirely in the
 * browser. pdf-lib and the font are only loaded the first time a PDF is
 * made, so the app itself stays small.
 *
 * Layout: business details and logo, the invoice title, number and dates,
 * who it's billed to, a line-item table that continues onto new pages
 * (repeating its header), totals with a tax breakdown, notes, payment
 * instructions, and a footer with page numbers on every page.
 */

const PAPER = { letter: [612, 792], a4: [595.28, 841.89] } as const
const MARGIN = 48

const hexToRgb = (hex: string) => {
  const match = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(hex.trim())
  if (!match) return [0.15, 0.39, 0.92] as const
  return [parseInt(match[1]!, 16) / 255, parseInt(match[2]!, 16) / 255, parseInt(match[3]!, 16) / 255] as const
}

const fetchBytes = async (path: string) => new Uint8Array(await (await fetch(`${import.meta.env.BASE_URL}${path}`)).arrayBuffer())

/** Any image data URL as PNG bytes (PDFs take PNG and JPEG; anything else is converted). */
const logoBytes = async (dataUrl: string): Promise<{ bytes: Uint8Array; kind: 'png' | 'jpg' } | null> => {
  const toBytes = (url: string) => Uint8Array.from(atob(url.split(',')[1] ?? ''), (char) => char.charCodeAt(0))
  if (dataUrl.startsWith('data:image/png')) return { bytes: toBytes(dataUrl), kind: 'png' }
  if (dataUrl.startsWith('data:image/jpeg')) return { bytes: toBytes(dataUrl), kind: 'jpg' }
  const image = new Image()
  image.src = dataUrl
  await image.decode().catch(() => undefined)
  if (!image.naturalWidth) return null
  const canvas = Object.assign(document.createElement('canvas'), { width: image.naturalWidth, height: image.naturalHeight })
  canvas.getContext('2d')?.drawImage(image, 0, 0)
  return { bytes: toBytes(canvas.toDataURL('image/png')), kind: 'png' }
}

export const buildInvoicePdf = async (invoice: Invoice, profile: BusinessProfile) => {
  const [{ PDFDocument, rgb }, { default: fontkit }] = await Promise.all([import('pdf-lib'), import('@pdf-lib/fontkit')])
  const doc = await PDFDocument.create()
  doc.registerFontkit(fontkit)
  const [regular, bold] = await Promise.all([
    fetchBytes('fonts/SourceSans3-Regular.ttf').then((bytes) => doc.embedFont(bytes, { subset: true })),
    fetchBytes('fonts/SourceSans3-Semibold.ttf').then((bytes) => doc.embedFont(bytes, { subset: true })),
  ])
  doc.setTitle(`Invoice ${invoice.number}`)
  doc.setAuthor(profile.name || 'Doan Ledger')
  doc.setCreator('Doan Ledger')

  const [pageWidth, pageHeight] = PAPER[paperFor(profile.locale)]
  const brand = rgb(...hexToRgb(profile.brandColor))
  const ink = rgb(0.1, 0.12, 0.16)
  const muted = rgb(0.42, 0.45, 0.5)
  const rule = rgb(0.86, 0.88, 0.91)
  const money = (cents: number) => formatMoney(cents, profile.currency, profile.locale)
  const date = (value: string) => formatDate(value, profile.locale)
  const content = pageWidth - MARGIN * 2
  type Font = typeof regular

  let page = doc.addPage([pageWidth, pageHeight])
  let y = pageHeight - MARGIN

  const text = (value: string, x: number, size: number, font: Font = regular, color = ink) => page.drawText(value, { x, y, size, font, color })
  const width = (value: string, size: number, font: Font = regular) => font.widthOfTextAtSize(value, size)
  const rightText = (value: string, right: number, size: number, font: Font = regular, color = ink) => text(value, right - width(value, size, font), size, font, color)

  /** Split text into lines that fit `maxWidth`, keeping the author's own line breaks. */
  const wrap = (value: string, size: number, maxWidth: number, font: Font = regular) =>
    value.split('\n').flatMap((paragraph) => {
      const words = paragraph.split(/\s+/).filter(Boolean)
      if (!words.length) return ['']
      const lines: string[] = []
      let current = ''
      for (const word of words) {
        const attempt = current ? `${current} ${word}` : word
        if (width(attempt, size, font) <= maxWidth || !current) current = attempt
        else {
          lines.push(current)
          current = word
        }
      }
      lines.push(current)
      return lines
    })

  // ---- Header ---------------------------------------------------------------
  const top = y
  let leftY = top
  if (profile.logo) {
    const logo = await logoBytes(profile.logo)
    if (logo) {
      const image = logo.kind === 'png' ? await doc.embedPng(logo.bytes) : await doc.embedJpg(logo.bytes)
      const scale = Math.min(140 / image.width, 56 / image.height, 1)
      page.drawImage(image, { x: MARGIN, y: top - image.height * scale, width: image.width * scale, height: image.height * scale })
      leftY = top - image.height * scale - 14
    }
  }
  y = leftY
  if (profile.name) {
    y -= 14
    text(profile.name, MARGIN, 14, bold)
  }
  const details = [...profile.address.split('\n'), profile.email, profile.phone, profile.website, profile.taxId && `Tax ID: ${profile.taxId}`].filter(Boolean)
  for (const line of details) {
    y -= 13
    text(line, MARGIN, 9.5, regular, muted)
  }
  const leftBottom = y

  y = top - 26
  rightText('INVOICE', pageWidth - MARGIN, 26, bold, brand)
  const meta: [string, string][] = [
    ['Invoice number', invoice.number],
    ['Issue date', date(invoice.issueDate)],
    ['Due date', date(invoice.dueDate)],
  ]
  y -= 10
  for (const [label, value] of meta) {
    y -= 15
    rightText(value, pageWidth - MARGIN, 10.5, bold)
    rightText(label, pageWidth - MARGIN - 110, 10, regular, muted)
  }
  if (invoice.status === 'paid') {
    y -= 26
    const stamp = 'PAID'
    const stampWidth = width(stamp, 14, bold) + 20
    page.drawRectangle({ x: pageWidth - MARGIN - stampWidth, y: y - 6, width: stampWidth, height: 24, borderColor: rgb(0.09, 0.6, 0.35), borderWidth: 1.5 })
    rightText(stamp, pageWidth - MARGIN - 10, 14, bold, rgb(0.09, 0.6, 0.35))
    if (invoice.paidAt) {
      y -= 18
      rightText(`on ${date(invoice.paidAt.slice(0, 10))}`, pageWidth - MARGIN, 9.5, regular, muted)
    }
  }
  if (invoice.status === 'void') {
    y -= 26
    rightText('VOID', pageWidth - MARGIN, 16, bold, rgb(0.75, 0.2, 0.2))
  }

  // ---- Bill to --------------------------------------------------------------
  y = Math.min(leftBottom, y) - 30
  text('BILL TO', MARGIN, 9, bold, muted)
  const billTo = [invoice.billTo.name, invoice.billTo.contact, ...invoice.billTo.address.split('\n'), invoice.billTo.email].filter(Boolean)
  billTo.forEach((line, index) => {
    y -= index === 0 ? 16 : 13
    text(line, MARGIN, index === 0 ? 11.5 : 10, index === 0 ? bold : regular, index === 0 ? ink : muted)
  })
  y -= 30

  // ---- Line items -----------------------------------------------------------
  const hasTax = invoice.lines.some((line) => line.taxRate > 0)
  const columns = { amount: pageWidth - MARGIN, tax: pageWidth - MARGIN - 96, price: pageWidth - MARGIN - (hasTax ? 150 : 96), qty: pageWidth - MARGIN - (hasTax ? 236 : 182) }
  const descriptionWidth = columns.qty - MARGIN - 52

  const tableHeader = () => {
    text('Description', MARGIN, 9, bold, brand)
    rightText('Qty', columns.qty, 9, bold, brand)
    rightText('Unit price', columns.price, 9, bold, brand)
    if (hasTax) rightText('Tax', columns.tax, 9, bold, brand)
    rightText('Amount', columns.amount, 9, bold, brand)
    page.drawLine({ start: { x: MARGIN, y: y - 7 }, end: { x: pageWidth - MARGIN, y: y - 7 }, thickness: 1.2, color: brand })
    y -= 24
  }

  const newPage = () => {
    page = doc.addPage([pageWidth, pageHeight])
    y = pageHeight - MARGIN
    text(`Invoice ${invoice.number} (continued)`, MARGIN, 10, bold, muted)
    y -= 28
  }

  tableHeader()
  for (const line of invoice.lines) {
    const lines = wrap(line.description || '—', 10.5, descriptionWidth)
    const rowHeight = lines.length * 14 + 10
    if (y - rowHeight < MARGIN + 50) {
      newPage()
      tableHeader()
    }
    const rowTop = y
    lines.forEach((part, index) => {
      text(part, MARGIN, 10.5)
      if (index === 0) {
        rightText(formatQuantity(line.quantity, profile.locale), columns.qty, 10.5)
        rightText(money(line.unitPrice), columns.price, 10.5)
        if (hasTax) rightText(line.taxRate ? formatPercent(line.taxRate, profile.locale) : '—', columns.tax, 10.5, regular, muted)
        rightText(money(lineAmount(line)), columns.amount, 10.5, bold)
      }
      y -= 14
    })
    y = rowTop - rowHeight
    page.drawLine({ start: { x: MARGIN, y: y + 12 }, end: { x: pageWidth - MARGIN, y: y + 12 }, thickness: 0.6, color: rule })
  }

  // ---- Totals ---------------------------------------------------------------
  const sum = totals(invoice)
  const rows: [string, string, boolean][] = [['Subtotal', money(sum.subtotal), false]]
  if (sum.discount) rows.push([invoice.discount.kind === 'percent' ? `Discount (${formatPercent(invoice.discount.value, profile.locale)})` : 'Discount', `−${money(sum.discount)}`, false])
  for (const item of sum.taxes) rows.push([`Tax ${formatPercent(item.rate, profile.locale)} on ${money(item.base)}`, money(item.tax), false])
  const needed = rows.length * 18 + 60
  if (y - needed < MARGIN + 30) newPage()
  y -= 6
  const labelRight = pageWidth - MARGIN - 110
  for (const [label, value] of rows) {
    rightText(label, labelRight, 10, regular, muted)
    rightText(value, pageWidth - MARGIN, 10.5)
    y -= 18
  }
  page.drawLine({ start: { x: labelRight - 120, y: y + 10 }, end: { x: pageWidth - MARGIN, y: y + 10 }, thickness: 1, color: rule })
  y -= 10
  rightText(invoice.status === 'paid' ? 'Total paid' : 'Total due', labelRight, 12, bold)
  rightText(money(sum.total), pageWidth - MARGIN, 16, bold, brand)
  y -= 36

  // ---- Notes and payment ----------------------------------------------------
  const block = (title: string, body: string) => {
    if (!body.trim()) return
    const lines = wrap(body, 10, content)
    if (y - (lines.length * 13 + 24) < MARGIN + 30) newPage()
    text(title, MARGIN, 9, bold, muted)
    y -= 15
    for (const line of lines) {
      text(line, MARGIN, 10)
      y -= 13
    }
    y -= 14
  }
  block('NOTES', invoice.notes)
  if (invoice.status !== 'paid' && invoice.status !== 'void') block('HOW TO PAY', profile.paymentInstructions)

  // ---- Footer on every page -------------------------------------------------
  const pages = doc.getPages()
  pages.forEach((each, index) => {
    if (profile.footer) {
      const footer = profile.footer
      const size = 9
      each.drawText(footer, { x: (pageWidth - regular.widthOfTextAtSize(footer, size)) / 2, y: MARGIN - 18, size, font: regular, color: muted })
    }
    if (pages.length > 1) {
      const label = `Page ${index + 1} of ${pages.length}`
      each.drawText(label, { x: pageWidth - MARGIN - regular.widthOfTextAtSize(label, 8.5), y: MARGIN - 18, size: 8.5, font: regular, color: muted })
    }
  })

  return doc.save()
}

/** A safe file name, e.g. "Invoice INV-0007 - Acme Ltd.pdf". */
export const pdfFileName = (invoice: Invoice) => `Invoice ${invoice.number}${invoice.billTo.name ? ` - ${invoice.billTo.name}` : ''}.pdf`.replace(/[\\/:*?"<>|]+/g, '-')
