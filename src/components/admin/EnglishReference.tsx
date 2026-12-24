'use client'
import { useDocumentInfo, useLocale } from '@payloadcms/ui'
import React, { useEffect, useState } from 'react'

/** Shows the English wording above the field while an editor is translating into another language. */
export function EnglishReference() {
  const { id } = useDocumentInfo()
  const { code } = useLocale()
  const [en, setEn] = useState<string | null>(null)

  useEffect(() => {
    if (!id || code === 'en') return
    let live = true
    fetch(`/api/site-strings/${id}?locale=en&fallback-locale=none&depth=0`, { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => live && setEn(typeof d?.text === 'string' ? d.text : null))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [id, code])

  if (!id || code === 'en') return null
  return (
    <div style={{ margin: '0 0 24px', padding: '12px 14px', border: '1px solid var(--theme-elevation-150)', borderRadius: 4 }}>
      <div style={{ fontSize: 12, opacity: 0.6, marginBottom: 4 }}>English (reference)</div>
      <div style={{ whiteSpace: 'pre-wrap' }}>{en ?? '—'}</div>
    </div>
  )
}
