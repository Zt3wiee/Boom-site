'use client'
import React, { useEffect, useState } from 'react'

import { BackLink, listMemoryKey } from './BackLink'

/** Field-slot wrapper so an edit screen can show "← Back to Projects" at the top of the form.
    Returns to the list with the filters the editor had (remembered by ListBack). */
export function DocBack({ href, label }: { href: string; label: string }) {
  const [target, setTarget] = useState(href)
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(listMemoryKey(href))
      if (saved) setTarget(`${href}?${saved}`)
    } catch {
      /* keep the plain list */
    }
  }, [href])
  return (
    <div className="boomback-doc">
      <BackLink href={target} label={label} />
    </div>
  )
}
