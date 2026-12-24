'use client'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Reads / writes one simple filter (`where[field][op]=value`) in the list's URL, keeping search, sort and the
    rest of the filters. Payload's own Filters button writes the same URL, so both stay in step. */
export function useQueryFilter() {
  const sp = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()

  const keyRe = (field: string, op: string) =>
    new RegExp(`^where\\[(?:(?:and|or)\\]\\[\\d+\\]\\[)*${esc(field)}\\]\\[${esc(op)}\\]$`)

  const get = (field: string, op: string): string => {
    const re = keyRe(field, op)
    for (const [k, v] of sp.entries()) if (re.test(k)) return v
    return ''
  }

  /** Replace all filters named in `changes`; an empty value clears that filter. Resets to page 1. */
  const set = (changes: { field: string; op: string; value: string }[]) => {
    const next = new URLSearchParams(sp.toString())
    for (const c of changes) {
      for (const k of [...next.keys()]) if (new RegExp(`^where\\[(?:(?:and|or)\\]\\[\\d+\\]\\[)*${esc(c.field)}\\]\\[`).test(k)) next.delete(k)
      if (c.value) next.set(`where[${c.field}][${c.op}]`, c.value)
    }
    next.set('page', '1')
    router.push(`${pathname}?${next.toString()}`)
  }

  return { get, set }
}
