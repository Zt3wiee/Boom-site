'use client'
import { useDocumentInfo, useLocale } from '@payloadcms/ui'
import React, { useEffect, useState } from 'react'

import './dashboard.css'

const NAME: Record<string, string> = { en: 'English', zh: '繁體中文', 'zh-hans': '简体中文', km: 'ខ្មែរ' }
type F = { path: string; label: string }
const DEFAULT_FIELDS: F[] = [{ path: 'title', label: 'Title' }, { path: 'kicker', label: 'Small label' }, { path: 'summary', label: 'Summary' }]
const pick = (o: unknown, path: string): string => {
  const v = path.split('.').reduce<unknown>((a, k) => (a && typeof a === 'object' ? (a as Record<string, unknown>)[k] : undefined), o)
  return typeof v === 'string' ? v : ''
}

/** Top of a form with texts in several languages: says which language is being edited and, for other languages,
    shows the English text to translate from. */
export function ToolLanguageNote(p: { collection?: string; fields?: F[]; what?: string }) {
  const collection = p.collection ?? 'tools'
  const fields = p.fields ?? DEFAULT_FIELDS
  const { id } = useDocumentInfo()
  const { code } = useLocale()
  const [en, setEn] = useState<unknown>(null)
  useEffect(() => {
    if (!id || code === 'en') return
    let live = true
    fetch(`/api/${collection}/${id}?locale=en&fallback-locale=none&depth=0`, { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => live && setEn(d))
      .catch(() => {})
    return () => { live = false }
  }, [id, code, collection])
  return (
    <div className="boomlang">
      <b>You are editing the {NAME[code] ?? code} texts.</b> Use <b>Language</b> (top right of the page) to switch to the other language. {p.what ?? 'Title, small label, summary and write-up are written once per language; everything else is shared.'}
      {code !== 'en' && en != null && (
        <div className="boomlang__ref">
          <div>English, to translate from:</div>
          {fields.map((f) => (pick(en, f.path) ? <p key={f.path}><small>{f.label}</small> {pick(en, f.path)}</p> : null))}
        </div>
      )}
    </div>
  )
}
