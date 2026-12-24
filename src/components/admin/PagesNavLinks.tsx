'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import React from 'react'

import './sectionEditor.css'

const PAGES = [
  { name: 'Home', note: 'The first page visitors see', menu: '', href: '/admin/page-text/home' },
  { name: 'About', note: 'Your story', menu: 'Called “BOOM” in the menu', href: '/admin/page-text/about' },
  { name: 'Services', note: 'What you offer, and prices', menu: 'Called “Design × Strategy” in the menu', href: '/admin/page-text/services' },
  { name: 'Work', note: 'Your projects', menu: '', href: '/admin/collections/work' },
  { name: 'Tools', note: 'Tools and notes', menu: '', href: '/admin/collections/tools' },
]

export function PagesNavLinks({ menuNames }: { menuNames: boolean }) {
  const path = usePathname()
  return (
    <div className="bpages">
      <div className="bpages__h">Pages</div>
      {PAGES.map((p) => (
        <Link key={p.name} href={p.href} aria-current={path.startsWith(p.href) ? 'page' : undefined}>
          {p.name}<small>{(menuNames && p.menu) || p.note}</small>
        </Link>
      ))}
    </div>
  )
}
