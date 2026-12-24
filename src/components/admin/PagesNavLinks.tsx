'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import React from 'react'

import { PAGE_META } from '@/lib/pageSections'

import './sectionEditor.css'

const GROUPS = [['Pages', ['home', 'about', 'services', 'work', 'tools']], ['On every page', ['header', 'footer', 'shared']]] as const

export function PagesNavLinks({ menuNames }: { menuNames: boolean }) {
  const path = usePathname()
  return GROUPS.map(([title, ids]) => (
    <div className="bpages" key={title}>
      <div className="bpages__h">{title}</div>
      {ids.map((id) => {
        const p = PAGE_META[id]
        return (
          <Link key={id} href={`/admin/page-text/${id}`} aria-current={path === `/admin/page-text/${id}` ? 'page' : undefined}>
            {p.name}<small>{(menuNames && p.menu) || p.note}</small>
          </Link>
        )
      })}
    </div>
  ))
}
