import { order } from './order'

export const supplier = {
  name: 'ООО Учебный поставщик',
  note: 'Вымышленная организация. Банковские реквизиты в счёте не указаны — документ учебный.',
}

export const invoiceFileName = `invoice-${order.invoice.number}.pdf`

/**
 * BASE_URL задаёт Vite: при base './' путь относительный,
 * поэтому сборка работает и в корне домена, и в подкаталоге.
 */
export const invoiceHref = `${import.meta.env.BASE_URL}materials/invoice-demo.pdf`

export const managerMailto = `mailto:${order.payer.email}?subject=${encodeURIComponent(
  `Заявка № ${order.number}: уточнение по позиции 10`,
)}`
