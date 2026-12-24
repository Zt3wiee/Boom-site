'use client'
import Link from 'next/link'
import React, { useEffect, useState } from 'react'

import { PAGE_OPTIONS } from '@/lib/siteStrings'

import { FilterSelect } from './FilterSelect'
import { useQueryFilter } from './useQueryFilter'

type Row = { page?: string; section?: string }
const FRIENDLY: Record<string, string> = { lede: 'Intro', eyebrow: 'Small heading', cta: 'Buttons', ctaPrimary: 'Main button', siteTitle: 'Site title', siteDescription: 'Site description' }
const pretty = (s: string) => FRIENDLY[s] ?? s.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase())

/** Page and Section dropdowns above the Website text list. */
export function StringsFilters() {
  const { get, set } = useQueryFilter()
  const [rows, setRows] = useState<Row[]>([])
  const page = get('page', 'equals')
  const section = get('section', 'equals')

  useEffect(() => {
    let live = true
    fetch('/api/site-strings?pagination=false&depth=0&select[page]=true&select[section]=true', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => live && d?.docs && setRows(d.docs))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [])

  const sections = [...new Set(rows.filter((r) => r.page === page && r.section).map((r) => r.section as string))]

  return (
    <div className="boomfilters">
      <FilterSelect
        label="Page"
        allLabel="All pages"
        value={page}
        options={PAGE_OPTIONS}
        onChange={(v) => set([{ field: 'page', op: 'equals', value: v }, { field: 'section', op: 'equals', value: '' }])}
      />
      {page && sections.length > 1 && (
        <FilterSelect
          label="Section"
          allLabel="All sections"
          value={section}
          options={sections.map((s) => ({ label: pretty(s), value: s }))}
          onChange={(v) => set([{ field: 'section', op: 'equals', value: v }])}
        />
      )}
      {(page === 'about' || page === 'home' || page === 'services' || page === 'tools' || page === 'work') && (
        <Link className="boomfilter__editor" href={`/admin/page-text/${page}`}>
          ✎ Open the {page === 'home' ? 'Home' : page === 'services' ? 'Services' : page === 'tools' ? 'Tools' : page === 'work' ? 'Work' : 'About'} page editor (easier) →
        </Link>
      )}
      {(page || section) && (
        <button type="button" className="boomfilter__clear" onClick={() => set([{ field: 'page', op: 'equals', value: '' }, { field: 'section', op: 'equals', value: '' }])}>
          Clear
        </button>
      )}
    </div>
  )
}
