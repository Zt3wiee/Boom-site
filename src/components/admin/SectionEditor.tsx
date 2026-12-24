'use client'
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import type { SectionState } from '@/lib/pageEditor'
import { diffValues, sameValues, type SectionDef, type SectionValues } from '@/lib/pageSections'

import { PicturePicker } from './PicturePicker'
import './dashboard.css'
import './sectionEditor.css'

type Loc = { code: string; label: string }
type Msg = { kind: 'ok' | 'error'; text: string } | null
type Ask = 'publish' | 'undo' | 'discard' | null
const FRAME_WIDTH = 900

const when = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

/** Edits one section of a page at a time. Nothing reaches the website until Publish. */
export function SectionEditor(p: {
  page: string; title: string; intro: string; path: string; siteUrl: string; sameSite: boolean; tenantId: number | string
  locales: Loc[]; sections: SectionDef[]; initial: Record<string, SectionState>; first: string; pictures: Record<string, string>; originalPhoto: string
}) {
  const [states, setStates] = useState(p.initial)
  const [id, setId] = useState(p.first)
  const def = p.sections.find((s) => s.id === id) as SectionDef
  const st = states[id]
  const saved = st.draft?.data ?? st.live
  const [values, setValues] = useState<SectionValues>(saved)
  const [lang, setLang] = useState(p.locales[0].code)
  const [active, setActive] = useState('')
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState<Msg>(null)
  const [ask, setAsk] = useState<Ask>(null)
  const [conflict, setConflict] = useState(false)
  const [picking, setPicking] = useState(false)
  const [pictures, setPictures] = useState(p.pictures)

  const dirty = !sameValues(values, saved)
  const toPublish = diffValues(values, st.live)
  const changes = toPublish.texts.length + (toPublish.photo ? 1 : 0)
  const labelOf = (key: string) => def.fields.find((f) => f.key === key)?.label ?? 'Text'
  const locLabel = (code: string) => p.locales.find((l) => l.code === code)?.label ?? code
  const isMissing = (key: string, loc: string) => loc !== 'en' && !!values.texts[key]?.en?.trim() && !values.texts[key]?.[loc]?.trim()
  const missing = def.fields.flatMap((f) => p.locales.filter((l) => isMissing(f.key, l.code)).map((l) => `${f.label} (${l.label})`))
  const photoUrl = (v: SectionValues['photo']) => (v != null && pictures[String(v)]) || p.originalPhoto

  const dirtyRef = useRef(dirty)
  useEffect(() => { dirtyRef.current = dirty }, [dirty])
  useEffect(() => {
    const beforeUnload = (e: BeforeUnloadEvent) => { if (dirtyRef.current) { e.preventDefault(); e.returnValue = '' } }
    const onClick = (e: MouseEvent) => {
      if (!dirtyRef.current) return
      const a = (e.target as HTMLElement | null)?.closest?.('a[href]') as HTMLAnchorElement | null
      if (!a || a.target === '_blank' || new URL(a.href, window.location.href).origin !== window.location.origin) return
      if (!window.confirm('You have changes that are not saved. Leave without saving them?')) { e.preventDefault(); e.stopPropagation() }
    }
    window.addEventListener('beforeunload', beforeUnload)
    document.addEventListener('click', onClick, true)
    return () => { window.removeEventListener('beforeunload', beforeUnload); document.removeEventListener('click', onClick, true) }
  }, [])

  const open = (next: string) => {
    if (next === id) return
    if (dirty && !window.confirm('You have changes that are not saved. Leave this section without saving them?')) return
    setId(next); setValues(states[next].draft?.data ?? states[next].live); setMsg(null); setAsk(null); setConflict(false); setActive('')
    window.history.replaceState(window.history.state, '', `?section=${next}`)
  }

  const call = async (action: string, extra: Record<string, unknown> = {}) => {
    try {
      const res = await fetch(`/api/page-editor/${action}`, {
        method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ tenant: p.tenantId, page: p.page, section: id, ...extra }),
      })
      const j = (await res.json()) as { state?: SectionState; errors?: { message: string }[]; reason?: string; live?: SectionValues }
      if (res.ok && j.state) return { state: j.state }
      return { error: j.errors?.[0]?.message ?? 'That did not work. Nothing was changed.', reason: j.reason, live: j.live }
    } catch {
      return { error: 'No connection. Your words are still here; please try again.' }
    }
  }
  const accept = (state: SectionState) => setStates((s) => ({ ...s, [id]: state }))

  /** Saves the boxes as a draft. Returns the new state, or null when it failed (the boxes keep their words). */
  const saveDraft = async (base?: SectionValues): Promise<SectionState | null> => {
    const r = await call('draft', { rev: st.draft?.rev ?? 0, data: values, base: base ?? st.draft?.base ?? st.live })
    if (!r.state) { setMsg({ kind: 'error', text: r.error as string }); return null }
    accept(r.state)
    return r.state
  }
  const run = async (name: string, fn: () => Promise<void>) => {
    if (busy) return
    setBusy(name); setMsg(null); setAsk(null)
    try { await fn() } finally { setBusy('') }
  }

  const onSave = () => run('Saving draft…', async () => { if (await saveDraft()) setMsg({ kind: 'ok', text: 'Draft saved. Visitors can’t see it yet.' }) })
  const onPreview = () => {
    const tab = window.open('about:blank', '_blank')
    void run('Opening preview…', async () => {
      if (dirty && !(await saveDraft())) { tab?.close(); return }
      const url = `${p.siteUrl}/${lang}${p.path}?preview=1${/^s\d/.test(id) ? `#${id}` : ''}`
      if (tab) { tab.opener = null; tab.location.href = url } else setMsg({ kind: 'error', text: 'Your browser blocked the preview tab. Allow pop-ups for this site and try again.' })
    })
  }
  const publishWith = async (rev: number) => {
    const r = await call('publish', { rev })
    if (r.state) { accept(r.state); setValues(r.state.live); setConflict(false); setMsg({ kind: 'ok', text: 'Published. Visitors can see it now.' }) }
    else if (r.reason === 'live' && r.live) { setStates((s) => ({ ...s, [id]: { ...s[id], live: r.live as SectionValues } })); setConflict(true) }
    else setMsg({ kind: 'error', text: r.error as string })
  }
  const onPublish = () => run('Publishing…', async () => {
    const s = dirty || !st.draft ? await saveDraft() : st
    if (s?.draft) await publishWith(s.draft.rev)
  })
  const onKeepMine = () => run('Publishing…', async () => { const s = await saveDraft(st.live); if (s?.draft) await publishWith(s.draft.rev) })
  const onDiscard = () => run('Removing draft…', async () => {
    const r = await call('discard', { rev: st.draft?.rev ?? 0 })
    if (r.state) { accept(r.state); setValues(r.state.live); setConflict(false); setMsg({ kind: 'ok', text: 'Draft removed. The boxes show what is on the website.' }) } else setMsg({ kind: 'error', text: r.error as string })
  })
  const last = st.history[0]
  const undoLabel = last?.action === 'undo' ? 'Bring back the undone version' : 'Undo last publish'
  const onUndo = () => run('Undoing…', async () => {
    const r = await call('undo', { history: last.id })
    if (r.state) {
      accept(r.state)
      if (!r.state.draft && !dirty) setValues(r.state.live)
      setMsg({ kind: 'ok', text: `Done. The previous version is on the website.${r.state.draft ? ' Your draft was kept.' : ''}` })
    } else setMsg({ kind: 'error', text: r.error as string })
  })

  const setText = (key: string, loc: string, v: string) => { setValues((s) => ({ ...s, texts: { ...s.texts, [key]: { ...s.texts[key], [loc]: v } } })); setMsg(null) }

  const status = busy || (dirty ? 'Changes not saved yet' : st.draft ? `Draft saved ${when(st.draft.at)}. Not on the website yet.` : 'This is what visitors see now.')

  return (
    <div className="bse">
      <div className="bse__top">
        <div><h1>{p.title}</h1><p>{p.intro}</p></div>
        <a className="bse__b" href={`${p.siteUrl}/${lang}${p.path}`} target="_blank" rel="noreferrer">Open the website page ↗</a>
      </div>
      <nav className="bse__secs" aria-label="Sections of this page">
        {p.sections.map((s) => (
          <button key={s.id} type="button" aria-current={s.id === id ? 'true' : undefined} disabled={!!busy} onClick={() => open(s.id)}>
            {s.name}{states[s.id].draft && <em>Draft</em>}
          </button>
        ))}
      </nav>
      <dl className="bse__help">
        {([['What is this?', def.what], ['Where is it?', def.where], ['What is it for?', def.use], ['What should I write?', def.tip]] as const).map(([q, a]) => (
          <div key={q}><dt>{q}</dt><dd>{a}</dd></div>
        ))}
      </dl>

      {conflict && (
        <div className="bse__note" role="alert">
          <b>The website changed after you started this draft. Nothing was published.</b>
          <p>Your words are safe. {changes ? `Your version is different from the website in: ${[...new Set(toPublish.texts.map(([k, l]) => `${labelOf(k)} (${locLabel(l)})`)), ...(toPublish.photo ? ['Photo'] : [])].join(', ')}.` : 'Both versions are now the same.'}</p>
          <button type="button" className="bse__b" onClick={onKeepMine} disabled={!!busy || !changes}>Publish my version</button>
          <button type="button" className="bse__b" onClick={onDiscard} disabled={!!busy}>Remove my draft and use the website version</button>
        </div>
      )}

      <div className="bse__work">
        <Preview {...{ def, values, lang, setLang, active, setActive }} locales={p.locales} photo={def.photo ? photoUrl(values.photo) : undefined}
          src={p.sameSite ? (l: string) => `/${l}${p.path}?preview=1&edit=${id}` : null} siteUrl={p.siteUrl} />
        <fieldset disabled={!!busy} className="bse__fields">
          {def.photo && (
            <div className="bse__f">
              <h3>Photo</h3><p>Visitors can click it to see it larger. Its place and size on the page stay the same.</p>
              <div className="bse__photo">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photoUrl(values.photo)} alt="" />
                <button type="button" id="bse-photo" className="bse__b" onFocus={() => setActive('photo')} onClick={() => setPicking(true)}>Change photo</button>
                {values.photo != null && <button type="button" className="bse__b" onClick={() => setValues((s) => ({ ...s, photo: null }))}>Use the original photo</button>}
              </div>
            </div>
          )}
          {def.fields.map((f) => (
            <div className="bse__f" key={f.key}>
              <h3>{f.label}</h3>{f.hint && <p>{f.hint}</p>}
              <div className="bse__langs">
                {p.locales.map((l) => {
                  const v = values.texts[f.key]?.[l.code] ?? ''
                  return (
                    <label key={l.code}>{l.label}
                      <textarea id={`${f.key}|${l.code}`} rows={f.long ? 4 : 1} lang={l.code === 'zh' ? 'zh-Hant' : l.code} value={v}
                        className={v !== (st.live.texts[f.key]?.[l.code] ?? '') ? 'is-changed' : ''}
                        onFocus={() => { setActive(f.key); setLang(l.code) }} onChange={(e) => setText(f.key, l.code, e.target.value)} />
                      {isMissing(f.key, l.code) && <span className="bse__miss">No translation yet: visitors see the English text.</span>}
                    </label>
                  )
                })}
              </div>
            </div>
          ))}
          {st.history.length > 0 && (
            <details className="bse__hist"><summary>Earlier changes to this section</summary>
              <ul>{st.history.map((h) => <li key={h.id}>{h.action === 'publish' ? 'Published' : 'Undone'} {when(h.at)}{h.by && ` by ${h.by}`}</li>)}</ul>
            </details>
          )}
        </fieldset>
      </div>

      <div className="bse__bar">
        {ask ? (
          <div className="bse__ask" role="alertdialog" aria-label="Please confirm">
            <div>
              {ask === 'publish' && <><b>Show {changes === 1 ? 'this change' : `these ${changes} changes`} to visitors?</b> {[...new Set(toPublish.texts.map(([k]) => labelOf(k))), ...(toPublish.photo ? ['Photo'] : [])].join(', ')}.{missing.length > 0 && <span className="bse__miss"> No translation: {missing.join(', ')}.</span>}</>}
              {ask === 'undo' && <><b>{last?.action === 'undo' ? 'Bring back the version you undid?' : 'Put the previous version of this section back on the website?'}</b> Drafts and earlier versions are kept.</>}
              {ask === 'discard' && <><b>Remove this draft?</b> Its changes will be lost. The website stays as it is.</>}
            </div>
            <button type="button" className="bse__b" onClick={() => setAsk(null)}>Cancel</button>
            <button type="button" className="bse__b is-main" autoFocus onClick={ask === 'publish' ? onPublish : ask === 'undo' ? onUndo : onDiscard}>{ask === 'publish' ? 'Yes, publish' : ask === 'undo' ? 'Yes, put it back' : 'Yes, remove draft'}</button>
          </div>
        ) : (
          <>
            <span role="status" className={msg?.kind === 'error' ? 'is-error' : ''}>{msg && !busy ? msg.text : status}</span>
            {st.draft && <button type="button" className="bse__b" disabled={!!busy} onClick={() => setAsk('discard')}>Remove draft</button>}
            {last && <button type="button" className="bse__b" disabled={!!busy || dirty} title={dirty ? 'Save your draft first' : undefined} onClick={() => setAsk('undo')}>{undoLabel}</button>}
            <button type="button" className="bse__b" disabled={!!busy || !dirty} onClick={onSave}>Save draft</button>
            <button type="button" className="bse__b" disabled={!!busy || !p.sameSite} onClick={onPreview}>Preview</button>
            <button type="button" className="bse__b is-main" disabled={!!busy || !changes || conflict} onClick={() => setAsk('publish')}>Publish</button>
          </>
        )}
      </div>

      {picking && (
        <PicturePicker tenantId={p.tenantId} onClose={() => setPicking(false)}
          onPick={(m) => { setPictures((s) => ({ ...s, [String(m.id)]: m.url })); setValues((s) => ({ ...s, photo: m.id })); setMsg(null); setPicking(false) }} />
      )}
    </div>
  )
}

/** The real website section in a frame, scaled to fit, showing the words as they are typed. */
function Preview(p: {
  def: SectionDef; values: SectionValues; lang: string; setLang: (l: string) => void; active: string; setActive: (k: string) => void
  locales: Loc[]; photo?: string; src: ((lang: string) => string) | null; siteUrl: string
}) {
  const { values, lang, photo, active, setActive } = p
  const frame = useRef<HTMLIFrameElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState(420)
  const [scale, setScale] = useState(0.6)
  const data = useMemo(() => ({
    boom: 'show', active, photo,
    texts: Object.fromEntries(Object.entries(values.texts).map(([k, v]) => [k, v[lang] || v.en || ''])),
  }), [values, lang, photo, active])
  const latest = useRef(data)
  const send = useCallback(() => frame.current?.contentWindow?.postMessage(latest.current, window.location.origin), [])
  useEffect(() => { latest.current = data; send() }, [data, send])

  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== frame.current?.contentWindow) return
      if (e.data?.boom === 'ready') send()
      if (e.data?.boom === 'size' && e.data.height > 0) setHeight(e.data.height)
      if (e.data?.boom === 'pick') {
        setActive(e.data.key)
        const el = document.getElementById(e.data.key === 'photo' ? 'bse-photo' : `${e.data.key}|${lang}`)
        el?.focus({ preventScroll: true })
        el?.scrollIntoView({ block: 'center' })
      }
    }
    window.addEventListener('message', on)
    const ro = new ResizeObserver(([x]) => setScale(x.contentRect.width / FRAME_WIDTH))
    if (box.current) ro.observe(box.current)
    return () => { window.removeEventListener('message', on); ro.disconnect() }
  }, [lang, send, setActive])

  return (
    <div className="bse__pv">
      <div className="bse__pvh">
        <span>Preview: click any text to edit it</span>
        <span role="group" aria-label="Preview language">
          {p.locales.map((l) => <button key={l.code} type="button" aria-pressed={l.code === lang} onClick={() => p.setLang(l.code)}>{l.label}</button>)}
        </span>
      </div>
      {p.src ? (
        <div ref={box} className="bse__frame" style={{ height: height * scale }}>
          <iframe ref={frame} key={`${p.def.id}-${lang}`} title={`Preview of “${p.def.name}”`} src={p.src(lang)} tabIndex={-1} style={{ width: FRAME_WIDTH, height, transform: `scale(${scale})` }} />
        </div>
      ) : (
        <p className="bse__nopv">To see the preview, log in on this website’s own address: <a href={`${p.siteUrl}/admin`}>{p.siteUrl}/admin</a></p>
      )}
    </div>
  )
}
