'use client'
import { useEditDepth } from '@payloadcms/ui'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import React, { useEffect } from 'react'

import './dashboard.css'

export const listMemoryKey = (path: string) => `boom:list:${path}`

/** "← Back to …" link shown above lists and edit screens. */
export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link className="boomback" href={href}>
      <span aria-hidden>←</span> {label}
    </Link>
  )
}

/** Above every list: back to the dashboard. Also remembers the list's current filters / search / page,
    so the back link on an edit screen returns to the list exactly as the editor left it. */
export function ListBack() {
  const path = usePathname()
  const search = useSearchParams().toString()
  const inDrawer = useEditDepth() > 0 // the same list is also shown inside pop-up pickers
  useEffect(() => {
    if (inDrawer) return
    try {
      sessionStorage.setItem(listMemoryKey(path), search)
    } catch {
      /* storage unavailable: back link falls back to the plain list */
    }
  }, [path, search, inDrawer])
  if (inDrawer) return null
  return (
    <div className="boomback-wrap">
      <BackLink href="/admin" label="Back to dashboard" />
    </div>
  )
}
