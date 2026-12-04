const moneyFormat = new Intl.NumberFormat('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export function formatMoney(cents: number): string {
  return moneyFormat.format(cents / 100)
}