/** Display formatting shared by the screen preview and the PDF. */

/** A YYYY-MM-DD date in the business's locale, e.g. "19 Nov 2026" or "Nov 19, 2026". */
export const formatDate = (date: string, locale: string) => {
  if (!date) return ''
  const [year, month, day] = date.split('-').map(Number) as [number, number, number]
  try {
    return new Intl.DateTimeFormat(locale || undefined, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(Date.UTC(year, month - 1, day)))
  } catch {
    return date
  }
}

export const formatPercent = (rate: number, locale: string) => `${new Intl.NumberFormat(locale || undefined, { maximumFractionDigits: 3 }).format(rate)}%`

export const formatQuantity = (quantity: number, locale: string) => new Intl.NumberFormat(locale || undefined, { maximumFractionDigits: 3 }).format(quantity)

/** Letter paper in the US, Canada and a few others; A4 everywhere else. */
export const paperFor = (locale: string): 'letter' | 'a4' => (/-(US|CA|MX|PH|CL|CO|VE)$/i.test(locale) ? 'letter' : 'a4')
