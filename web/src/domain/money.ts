const numberFormat = new Intl.NumberFormat('ru-RU', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/** 13178600 -> "131 786,00 ₽". Деньги везде хранятся в копейках целыми числами. */
export function formatRub(kopecks: number): string {
  return `${numberFormat.format(kopecks / 100)}\u00A0₽`
}

/** 8 + "шт." -> "8 шт." */
export function formatQuantity(quantity: number, unit: string): string {
  return `${quantity}\u00A0${unit}`
}
