'use client'
import { useField, useFormFields } from '@payloadcms/ui'
import React, { useEffect, useState } from 'react'

import { PicturePicker, type Picked } from './PicturePicker'
import './dashboard.css'

const tenantFromCookie = () => {
  if (typeof document === 'undefined') return null
  const m = document.cookie.match(/(?:^|; )payload-tenant=([^;]+)/)
  return m ? decodeURIComponent(m[1]) : null
}

/** The project's cover picture: shows the current picture, "Change picture" opens the Images library / upload window.
    Stores the same value as the standard upload field (a media id), so no data changes. */
export function CoverField({ path }: { path: string }) {
  const { value, setValue } = useField<number | string | { id: number | string } | null>({ path })
  const tenantValue = useFormFields(([fields]) => fields?.tenant?.value) as number | string | { id: number | string } | undefined
  const tenantId = (typeof tenantValue === 'object' && tenantValue ? tenantValue.id : tenantValue) ?? tenantFromCookie()
  const id = value && typeof value === 'object' ? value.id : value
  const [pic, setPic] = useState<Picked | null>(null)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!id) { setPic(null); return }
    if (pic && String(pic.id) === String(id)) return
    let live = true
    fetch(`/api/media/${id}?depth=0`, { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => live && d && setPic({ id: d.id, url: d.url, alt: d.alt ?? '' }))
      .catch(() => {})
    return () => { live = false }
  }, [id, pic])

  return (
    <div className="boompic boompic--form">
      <div className="boompic__label">Cover picture<small>the picture on this project’s card on the Work page</small></div>
      <div className="boompic__body">
        {id && pic ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="boompic__img boompic__img--wide" src={pic.url} alt={pic.alt} />
        ) : (
          <div className="boompic__img boompic__img--wide boompic__img--none">No picture yet</div>
        )}
        <div className="boompic__txt">
          <b>{id ? pic?.alt || 'Your picture' : 'The card shows its colored background'}</b>
          <p>Shown cropped to 4:3 (the first card on the page is wider). Keep the main subject in the middle. Pictures you upload here are also saved in Images.</p>
          <div className="boompic__btns">
            <button type="button" className="boompic__btn" onClick={() => setOpen(true)}>{id ? 'Change picture' : 'Add picture'}</button>
            {id && <button type="button" className="boompic__btn boompic__btn--ghost" onClick={() => { setValue(null); setPic(null) }}>Remove picture</button>}
          </div>
        </div>
      </div>
      {open && tenantId != null && (
        <PicturePicker tenantId={tenantId} onClose={() => setOpen(false)} onPick={(m) => { setValue(m.id); setPic(m); setOpen(false) }} />
      )}
    </div>
  )
}
