/** Whole tokens as plain decimal strings. Never use JS floats for token amounts. */
export interface Schedule {
  amount: string
  decimals: number
  start: string
  cliff: string
  end: string
}

export function units(value: string, decimals: number): bigint {
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 9)
    throw Error('Use an integer between 0 and 9 for decimals.')
  if (typeof value !== 'string' || !/^(0|[1-9]\d{0,19})(\.\d{1,9})?$/.test(value))
    throw Error('Enter a positive decimal amount without commas or exponents.')
  const [whole, fractional = ''] = value.split('.')
  if (fractional.length > decimals) throw Error('Too many decimal places for this mint.')
  const raw = BigInt(whole + fractional.padEnd(decimals, '0'))
  if (raw === BigInt(0) || raw > BigInt('18446744073709551615'))
    throw Error('Amount is outside the SPL token range.')
  return raw
}

export function display(raw: bigint, decimals: number): string {
  if (!decimals) return String(raw)
  const digits = String(raw).padStart(decimals + 1, '0')
  const suffix = digits.slice(-decimals).replace(/0+$/, '')
  return digits.slice(0, -decimals) + (suffix && '.' + suffix)
}

function time(value: string): number {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d{3})?Z$/.test(value))
    throw Error('Use UTC dates with seconds, such as 2030-06-01T18:00:00Z.')
  const ms = Date.parse(value)
  if (!Number.isFinite(ms) || ms < 0 || new Date(ms).toISOString().slice(0, 19) !== value.slice(0, 19))
    throw Error('Invalid calendar date.')
  return Math.floor(ms / 1000)
}

/** Choose the most frequent equal installments that end exactly on the requested second. */
export function schedule(input: Schedule) {
  const start = time(input.start),
    cliff = time(input.cliff),
    end = time(input.end)
  if (start > cliff || cliff >= end) throw Error('Cliff must be on or after start and before end.')
  const raw = units(input.amount, input.decimals)
  const duration = end - cliff
  let a = raw,
    b = BigInt(duration)
  while (b !== BigInt(0)) [a, b] = [b, a % b]
  return { start, cliff, end, raw, installments: Number(a), period: duration / Number(a), per: raw / a }
}

export function vest(input: Schedule & { now?: string }) {
  const s = schedule(input)
  const now = input.now === undefined ? Math.floor(Date.now() / 1000) : time(input.now)
  const count = Math.max(0, Math.min(s.installments, Math.floor((now - s.cliff) / s.period)))
  const vested = s.per * BigInt(count)
  return {
    vested: display(vested, input.decimals),
    remaining: display(s.raw - vested, input.decimals),
    nextUnlock:
      count === s.installments ? null : new Date((s.cliff + (count + 1) * s.period) * 1000).toISOString(),
    periodSeconds: s.period,
    installments: s.installments,
    amountPerPeriod: display(s.per, input.decimals),
  }
}
