'use client'
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import type { SectionState } from '@/lib/pageEditor'
import { changedNames, countDiff, diffValues, problems, sameValues, type ImageField, type SectionDef, type SectionValues, type TextField } from '@/lib/pageSections'

import { AddService } from './AddService'
import { MoreFields } from './MoreFields'
import { PicturePicker } from './PicturePicker'
import './dashboard.css'
import './sectionEditor.css'

type Loc = { code: string; label: string }
type Msg = { kind: 'ok' | 'error'; text: string } | null
type Ask = 'publish' | 'undo' | 'discard' | null
const FRAME_WIDTH = 900
type Picking = { field: string } | { gallery: true } | null

const when = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

/** Edits one section of a page at a time. Nothing reaches the website until Publish. */
export function SectionEditor(p: {
  page: string; title: string; intro: string; path: string; siteUrl: string; sameSite: boolean; tenantId: number | string
  locales: Loc[]; sections: SectionDef[]; initial: Record<string, SectionState>; first: string; pictures: Record<string, string>
  /** First tab: the list of projects or tools. */
  list?: { label: string; href: string }
  /** Puts the sections under one tab next to the list. */
  group?: string
  /** Super admins only: the full record with technical settings. */
  devHref?: string
  /** The four groups a new service can go in. */
  stations?: { value: string; label: string }[]
  /** What was just done before the page loaded again: `added:<service>` or `removed`. */
  done?: string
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
  const added = p.done?.match(/^added:(.+)$/)?.[1]
  const [msg, setMsg] = useState<Msg>(added ? { kind: 'ok', text: 'Service added. You can choose it in your projects now.' } : p.done === 'removed' ? { kind: 'ok', text: 'Service removed from your list.' } : null)
  const [ask, setAsk] = useState<Ask>(null)
  const [conflict, setConflict] = useState(false)
  const [picking, setPicking] = useState<Picking>(null)
  const [pictures, setPictures] = useState(p.pictures)
  const [view, setView] = useState(0)
  const [allWords, setAllWords] = useState(!!p.done)
  const [removing, setRemoving] = useState('')

  const dirty = !sameValues(values, saved)
  const toPublish = diffValues(values, st.live)
  const changes = countDiff(toPublish)
  const names = changedNames(def, toPublish)
  const single = p.sections.length === 1 && !!p.list
  const isMissing = (key: string, loc: string) => loc !== 'en' && !!values.texts[key]?.en?.trim() && !values.texts[key]?.[loc]?.trim()
  const missing = def.fields.filter((f) => !f.one).flatMap((f) => p.locales.filter((l) => isMissing(f.key, l.code)).map((l) => `${f.group ? `${f.group}: ` : ''}${f.label} (${l.label})`))
  const urlOf = (v: number | string | null | undefined) => (v != null && pictures[String(v)]) || null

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

  useEffect(() => {
    if (!p.done) return
    window.history.replaceState(window.history.state, '', `?section=${p.first}`)
    if (added) document.getElementById(`subs.${added}.t|en`)?.scrollIntoView({ block: 'center' })
  }, [p.done, p.first, added])

  const open = (next: string) => {
    if (next === id) return
    if (dirty && !window.confirm('You have changes that are not saved. Leave this section without saving them?')) return
    setId(next); setValues(states[next].draft?.data ?? states[next].live); setMsg(null); setAsk(null); setConflict(false); setActive(''); setView(0)
    window.history.replaceState(window.history.state, '', `?section=${next}`)
    window.scrollTo({ top: 0 })
  }

  const call = async (action: string, extra: Record<string, unknown> = {}) => {
    try {
      const res = await fetch(`/api/page-editor/${action}`, {
        method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ tenant: p.tenantId, page: p.page, section: id, ...extra }),
      })
      const j = (await res.json()) as { state?: SectionState; key?: string; errors?: { message: string }[]; reason?: string; live?: SectionValues }
      if (res.ok && j.state) return { state: j.state, key: j.key }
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
      const v = def.views[0]
      const item = id.match(/^item-(\d+)$/)
      const q = new URLSearchParams({ preview: '1', ...(item ? { item: `${p.page}:${item[1]}` } : v?.show[0] ? { at: v.show[0] } : {}) })
      const url = `${p.siteUrl}/${lang}${v?.path ?? p.path}?${q}`
      if (tab) { tab.opener = null; tab.location.href = url } else setMsg({ kind: 'error', text: 'Your browser blocked the preview tab. Allow pop-ups for this site and try again.' })
    })
  }
  const publishWith = async (rev: number) => {
    const r = await call('publish', { rev })
    if (r.state) { accept(r.state); setValues(r.state.live); setConflict(false); setMsg({ kind: 'ok', text: 'Published. Visitors can see it now.' }) }
    else if (r.reason === 'live' && r.live) { setStates((s) => ({ ...s, [id]: { ...s[id], live: r.live as SectionValues } })); setConflict(true) }
    else setMsg({ kind: 'error', text: r.error as string })
  }
  const askPublish = () => {
    const wrong = problems(def, values, st.live)
    if (wrong.length) setMsg({ kind: 'error', text: `Please check first: ${wrong.join(' ')}` })
    else { setMsg(null); setAsk('publish') }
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

  /** Adding or removing a service changes the list of boxes, so the page loads again. */
  const onService = (action: 'add-service' | 'remove-service', extra: Record<string, unknown>) => run(action === 'add-service' ? 'Adding…' : 'Removing…', async () => {
    const r = await call(action, extra)
    if (!r.state) { setMsg({ kind: 'error', text: r.error as string }); return }
    window.location.href = `?${new URLSearchParams({ section: 'names', done: r.key ? `added:${r.key}` : 'removed' })}`
  })

  const setText = (key: string, loc: string | null, v: string) => {
    setValues((s) => ({ ...s, texts: { ...s.texts, [key]: loc ? { ...s.texts[key], [loc]: v } : Object.fromEntries(p.locales.map((l) => [l.code, v])) } }))
    setMsg(null)
  }
  const setMore = (name: string, v: unknown) => { setValues((s) => ({ ...s, more: { ...s.more, [name]: v } })); setMsg(null) }
  const setImage = (field: string, v: number | string | null) => { setValues((s) => ({ ...s, images: { ...s.images, [field]: v } })); setMsg(null) }

  const status = busy || (dirty ? 'Changes not saved yet' : st.draft ? `Draft saved ${when(st.draft.at)}. Not on the website yet.` : 'This is what visitors see now.')

  const image = (im: ImageField, bare = false) => {
            const url = urlOf(values.images?.[im.field]) ?? im.original
            return (
              <div className="bse__f" key={im.field}>
                {!bare && <><h3>{im.label}</h3><p>{im.hint}</p></>}
                <div className={`bse__photo ${im.field === 'headerLogo' ? 'is-logo' : ''}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {url ? <img src={url} alt="" /> : <span className="bse__nopic">{im.field === 'headerLogo' ? 'The original BOOM logo is used now' : 'No picture yet'}</span>}
                  <button type="button" id={`bse-pic-${im.field}`} className="bse__b" onFocus={() => setActive('picture')} onClick={() => { if (im.field === 'cover') setView(1); setPicking({ field: im.field }) }}>{url ? 'Change picture' : 'Choose a picture'}</button>
                  {values.images?.[im.field] != null && <button type="button" className="bse__b" onClick={() => setImage(im.field, null)}>{im.original || im.field === 'headerLogo' ? 'Use the original' : 'Remove picture'}</button>}
                </div>
              </div>
            )
  }
  const field = (f: TextField, i: number) => {
            const start = !def.steps && f.group && f.group !== def.fields[i - 1]?.group
            const changed = (l: string) => (values.texts[f.key]?.[l] ?? '') !== (st.live.texts[f.key]?.[l] ?? '')
            return (
              <React.Fragment key={f.key}>
                {start && <h2 className="bse__g">{f.group}</h2>}
                <div className={`bse__f ${f.group || def.steps ? 'is-sub' : ''}`}>
                  <h3>{f.label}</h3>{f.hint && <p>{f.hint}</p>}{f.used && <p><b>{f.used.group}</b> · {usedBy(f.used)}</p>}
                  {f.kind === 'switch' ? (
                    <label className="boomswitch bse__sw">
                      <input type="checkbox" checked={values.texts[f.key]?.en === 'on'} onChange={(e) => setText(f.key, null, e.target.checked ? 'on' : 'off')} />
                      <span className="boomswitch__track" /><span>{values.texts[f.key]?.en === 'on' ? 'On: visitors see this section' : 'Off: visitors do not see this section'}</span>
                    </label>
                  ) : f.one ? (
                    <div className="bse__langs is-one"><label>All languages
                      <textarea id={`${f.key}|en`} rows={1} value={values.texts[f.key]?.en ?? ''} inputMode={f.kind === 'price' ? 'numeric' : f.kind} className={changed('en') ? 'is-changed' : ''}
                        onFocus={() => setActive(f.key)} onChange={(e) => setText(f.key, null, e.target.value.replace(/\n/g, ''))} />
                    </label></div>
                  ) : (
                    <div className="bse__langs">
                      {p.locales.map((l) => (
                        <label key={l.code}>{l.label}
                          <textarea id={`${f.key}|${l.code}`} rows={f.long ? 4 : 1} lang={l.code === 'zh' ? 'zh-Hant' : l.code} value={values.texts[f.key]?.[l.code] ?? ''} className={changed(l.code) ? 'is-changed' : ''}
                            onFocus={() => { setActive(f.key); setLang(l.code) }} onChange={(e) => setText(f.key, l.code, e.target.value)} />
                          {isMissing(f.key, l.code) && <span className="bse__miss">No translation yet: visitors see the English text.</span>}
                        </label>
                      ))}
                    </div>
                  )}
                  {f.used && !f.used.shown && !f.used.hidden && (removing === f.key ? (
                    <div className="bse__mini" role="alertdialog" aria-label="Please confirm">
                      <b>Remove “{st.live.texts[f.key]?.en}” from your list?</b>
                      <button type="button" className="bse__b" onClick={() => setRemoving('')}>Cancel</button>
                      <button type="button" className="bse__b is-main" autoFocus onClick={() => onService('remove-service', { key: f.key.split('.')[1] })}>Yes, remove it</button>
                    </div>
                  ) : <button type="button" className="bse__b bse__rm" disabled={dirty} title={dirty ? 'Save your draft first' : undefined} aria-label={`Remove ${st.live.texts[f.key]?.en}`} onClick={() => setRemoving(f.key)}>Remove</button>)}
                </div>
              </React.Fragment>
            )
  }
  /** Words visitors see first; the others behind one button (open by itself when one of them was changed). */
  const words = () => {
    const now = def.fields.filter((f) => f.used?.shown), rest = def.fields.filter((f) => !f.used?.shown)
    const open = allWords || rest.some((f) => p.locales.some((l) => (values.texts[f.key]?.[l.code] ?? '') !== (st.live.texts[f.key]?.[l.code] ?? '')))
    return (
      <>
        {p.stations && <AddService locales={p.locales} stations={p.stations} blocked={dirty} onAdd={(names, station) => onService('add-service', { names, station })} />}
        <h2 className="bse__g">Visitors see now ({now.length})</h2>
        {now.length ? now.map((f) => field(f, def.fields.indexOf(f))) : <p>None yet. Names appear once a project that uses them is on your website.</p>}
        {rest.length > 0 && <p><button type="button" className="bse__b" aria-expanded={open} onClick={() => setAllWords(!open)}>{open ? 'Close' : 'Show'} {rest.length} {rest.length === 1 ? 'word' : 'words'} visitors don’t see yet</button></p>}
        {open && rest.map((f) => field(f, def.fields.indexOf(f)))}
      </>
    )
  }
  const more = (only?: string[], bare = false) => (
    <MoreFields {...{ def, values, setMore, pictures, only, bare }} live={st.live} locales={p.locales} onAddPicture={() => { setView(0); setPicking({ gallery: true }) }} />
  )

  return (
    <div className="bse">
      <div className="bse__top">
        <div><h1>{p.title}</h1><p>{p.intro}</p></div>
        {p.devHref && <a className="bse__b" href={p.devHref}>Technical settings</a>}
        {(!single || !!st.live.more?.visible) && <a className="bse__b" href={`${p.siteUrl}/${lang}${(single && def.views[0]?.path) || p.path}`} target="_blank" rel="noreferrer">Open the website page ↗</a>}
      </div>
      {single && p.list ? <p className="bse__back"><a href={p.list.href}>← {p.list.label}</a></p> : (
        <>
        {p.list && p.group && (
          <nav className="bse__secs" aria-label="Parts of this page"><a href={p.list.href}>{p.list.label}</a><a href={`?section=${id}`} aria-current="true">{p.group}</a></nav>
        )}
        <nav className={`bse__secs ${p.group ? 'is-small' : ''}`} aria-label="Sections of this page">
          {p.list && !p.group && <a href={p.list.href}>{p.list.label}</a>}
          {p.sections.map((s) => (
            <button key={s.id} type="button" aria-current={s.id === id ? 'true' : undefined} disabled={!!busy} onClick={() => open(s.id)}>
              {s.name}{states[s.id].draft && <em>Draft</em>}
            </button>
          ))}
        </nav>
        </>
      )}
      <dl className="bse__help">
        {([['What is this?', def.what], ['Where is it?', def.where], ['What is it for?', def.use], ['What should I write?', def.tip]] as const).map(([q, a]) => (
          <div key={q}><dt>{q}</dt><dd>{a}</dd></div>
        ))}
      </dl>
      {(def.note || def.link) && <p className="bse__info">{def.note} {def.link && <>{def.link.text} <a href={def.link.href}>{def.link.label}</a></>}</p>}

      {conflict && (
        <div className="bse__note" role="alert">
          <b>The website changed after you started this draft. Nothing was published.</b>
          <p>Your words are safe. {changes ? `Your version is different from the website in: ${names.join(', ')}.` : 'Both versions are now the same.'}</p>
          <button type="button" className="bse__b" onClick={onKeepMine} disabled={!!busy || !changes}>Publish my version</button>
          <button type="button" className="bse__b" onClick={onDiscard} disabled={!!busy}>Remove my draft and use the website version</button>
        </div>
      )}

      <div className="bse__work">
        <Preview key={id} {...{ view, setView, def, values, lang, setLang, active, setActive }} page={p.page} locales={p.locales} pictures={pictures}
          sameSite={p.sameSite} siteUrl={p.siteUrl} saved={saved} later={!!def.more && (diffValues(values, saved).more.length > 0 || diffValues(values, saved).images.length > 0)} />
        <fieldset disabled={!!busy} className="bse__fields">
          {def.more?.some((m) => m.name === 'visible') && more(['visible'])}
          {def.steps ? def.steps.map((step, n) => {
            const bare = step.has.length === 1
            return (
              <section className="bse__step" key={step.title} aria-labelledby={`step-${n}`}>
                <div className="bse__steph">
                  <div><h2 id={`step-${n}`}><i aria-hidden="true">{n + 1}</i>{step.title}</h2>{step.hint && <p>{step.hint}</p>}</div>
                  {step.art && <Where art={step.art} />}
                </div>
                {step.has.map((k) => {
                  const im = def.images?.find((x) => x.field === k)
                  const f = def.fields.findIndex((x) => x.key === k)
                  return <React.Fragment key={k}>{im ? image(im, bare) : f >= 0 ? field(def.fields[f], f) : more([k], bare)}</React.Fragment>
                })}
              </section>
            )
          }) : <>
            {def.images?.map((im) => image(im))}
            {def.fields.some((f) => f.used) ? words() : def.fields.map(field)}
            {def.more && more()}
          </>}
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
              {ask === 'publish' && <><b>Show {changes === 1 ? 'this change' : `these ${changes} changes`} to visitors?</b> {names.slice(0, 8).join(', ')}{names.length > 8 && ` and ${names.length - 8} more`}.{missing.length > 0 && <span className="bse__miss"> No translation: {missing.slice(0, 4).join(', ')}{missing.length > 4 && ` and ${missing.length - 4} more`}.</span>}</>}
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
            <button type="button" className="bse__b" disabled={!!busy || !p.sameSite || def.mock === 'browser'} title={def.mock ? 'The preview is on this page' : undefined} onClick={onPreview}>Preview</button>
            <button type="button" className="bse__b is-main" disabled={!!busy || !changes || conflict} onClick={askPublish}>Publish</button>
          </>
        )}
      </div>

      {picking && (
        <PicturePicker tenantId={p.tenantId} onClose={() => setPicking(null)}
          many={'gallery' in picking ? { taken: ((values.more?.gallery as (number | string)[]) ?? []).map(String), name: values.texts.title?.en?.trim() || def.name, onPick: (list) => {
            setPictures((s) => ({ ...s, ...Object.fromEntries(list.map((m) => [String(m.id), m.url])) }))
            setValues((s) => ({ ...s, more: { ...s.more, gallery: [...((s.more?.gallery as (number | string)[]) ?? []), ...list.map((m) => m.id)] } }))
            setMsg(null)
          } } : undefined}
          onPick={(m) => {
            setPictures((s) => ({ ...s, [String(m.id)]: m.url }))
            if ('field' in picking) setImage(picking.field, m.id)
            setPicking(null)
          }} />
      )}
    </div>
  )
}

const usedBy = (u: { shown: number; hidden: number }) => {
  const n = (x: number, w: string) => `${x} ${w}${x === 1 ? '' : 's'}`
  if (!u.shown && !u.hidden) return 'No project uses it yet.'
  return `Used by ${[u.shown && `${n(u.shown, 'project')} on your website`, u.hidden && n(u.hidden, 'hidden project')].filter(Boolean).join(' and ')}.`
}
const unseen = (def: SectionDef, key: string) => {
  const f = def.fields.find((x) => x.key === key)
  return f?.unseen ?? `These words are saved, but they are not in this preview. ${f?.hint?.startsWith('Not visible') ? f.hint : 'The website only shows them in certain situations.'}`
}

/** A small drawing of where a picture appears on the website. */
function Where({ art }: { art: 'card' | 'inside' }) {
  return (
    <svg className="bse__where" viewBox="0 0 120 76" role="img" aria-label={art === 'card' ? 'Drawing: the picture on a project card on the Work page' : 'Drawing: a row of pictures on the project’s own page'}>
      <rect x="1" y="1" width="118" height="74" rx="5" className="is-page" />
      {art === 'card' ? <>
        <rect x="10" y="9" width="34" height="5" rx="2" /><rect x="10" y="22" width="30" height="24" rx="2" className="is-on" /><rect x="45" y="22" width="30" height="24" rx="2" /><rect x="80" y="22" width="30" height="24" rx="2" />
        <rect x="10" y="50" width="22" height="4" rx="2" /><rect x="45" y="50" width="22" height="4" rx="2" /><rect x="80" y="50" width="22" height="4" rx="2" />
      </> : <>
        <rect x="10" y="9" width="52" height="6" rx="2" /><rect x="10" y="19" width="34" height="4" rx="2" />
        <rect x="2" y="32" width="18" height="28" className="is-on" /><rect x="25" y="32" width="70" height="28" rx="2" className="is-on" /><rect x="100" y="32" width="18" height="28" className="is-on" />
        <path d="M47 68h-9m3-3-3 3 3 3M73 68h9m-3-3 3 3-3 3" />
      </>}
    </svg>
  )
}

/** The real website section in a frame, scaled to fit, showing the words as they are typed. */
function Preview(p: {
  page: string; def: SectionDef; values: SectionValues; saved: SectionValues; lang: string; setLang: (l: string) => void; active: string; setActive: (k: string) => void
  locales: Loc[]; pictures: Record<string, string>; sameSite: boolean; siteUrl: string; later: boolean; view: number; setView: (i: number) => void
}) {
  const { def, values, lang, active, setActive, pictures, view, setView } = p
  const frame = useRef<HTMLIFrameElement>(null)
  const [box, setBox] = useState<HTMLDivElement | null>(null)
  const [height, setHeight] = useState(320)
  const [width, setWidth] = useState(0)
  const [found, setFound] = useState({ key: '', visible: true, any: true })
  const v = def.views[view] ?? def.views[0]
  const full = v?.width ?? FRAME_WIDTH
  const scale = width / full
  const data = useMemo(() => ({
    boom: 'show', active,
    texts: Object.fromEntries(Object.entries(values.texts).map(([k, t]) => [k, t[lang] || t.en || ''])),
    pictures: (def.images ?? []).flatMap((i) => {
      const url = pictures[String(values.images?.[i.field])] ?? i.original
      return i.selector && url ? [{ selector: i.selector, url }] : []
    }),
  }), [values, lang, active, def, pictures])
  const latest = useRef(data)
  const send = useCallback(() => frame.current?.contentWindow?.postMessage(latest.current, window.location.origin), [])
  useEffect(() => { latest.current = data; send() }, [data, send])

  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || !frame.current || e.source !== frame.current.contentWindow) return
      if (e.data?.boom === 'ready') send()
      if (e.data?.boom === 'size') setHeight(Math.max(60, Math.min(e.data.height, 6000)))
      if (e.data?.boom === 'found') setFound(e.data)
      if (e.data?.boom === 'pick') {
        const k = String(e.data.key)
        setActive(k)
        const el = k === 'picture' ? document.querySelector<HTMLElement>('[id^="bse-pic-"]') : (document.getElementById(`${k}|${lang}`) ?? document.getElementById(`${k}|en`))
        el?.focus({ preventScroll: true })
        el?.scrollIntoView({ block: 'center' })
      }
    }
    window.addEventListener('message', on)
    return () => window.removeEventListener('message', on)
  }, [lang, send, setActive])
  useEffect(() => {
    if (!box) return
    const ro = new ResizeObserver(([x]) => setWidth(x.contentRect.width))
    ro.observe(box)
    return () => ro.disconnect()
  }, [box])

  // Pictures and settings are drawn by the website itself, so the frame loads again when those are saved.
  const drawn = JSON.stringify([p.saved.images, p.saved.more])
  const text = (k: string) => values.texts[k]?.[lang] || values.texts[k]?.en || ''
  return (
    <div className="bse__pv">
      <div className="bse__pvh">
        {def.views.length > 1 ? (
          <span role="group" aria-label="What to preview">{def.views.map((x, i) => <button key={x.label} type="button" aria-pressed={i === view} onClick={() => setView(i)}>{x.label}</button>)}</span>
        ) : <span>{def.mock ? 'Preview' : 'Preview: click any text to edit it'}</span>}
        <span role="group" aria-label="Preview language">
          {p.locales.map((l) => <button key={l.code} type="button" aria-pressed={l.code === lang} onClick={() => p.setLang(l.code)}>{l.label}</button>)}
        </span>
      </div>
      {def.mock === 'browser' ? (
        <BrowserMock title={text('siteTitle')} description={text('siteDescription')} host={p.siteUrl.replace(/^https?:\/\//, '')} icon={pictures[String(values.images?.favicon)]} share={pictures[String(values.images?.shareImage)]} />
      ) : !p.sameSite ? (
        <p className="bse__nopv">To see the preview, log in on this website’s own address: <a href={`${p.siteUrl}/admin`}>{p.siteUrl}/admin</a></p>
      ) : !v ? (
        <p className="bse__nopv">There is nothing to preview yet. These words appear once you show {p.page === 'tools' ? 'a tool' : 'a project'} on the website.</p>
      ) : (
        <>
          {p.later && <p className="bse__tip">Pictures and settings appear here after you save the draft.</p>}
          {!found.any && <p className="bse__tip">This part is not on the website page at the moment.</p>}
          {found.any && active && active !== 'picture' && found.key === active && !found.visible && <p className="bse__tip">{unseen(def, active)}</p>}
          <div ref={setBox} className="bse__scroll" tabIndex={-1}>
            <div className="bse__frame" style={{ height: height * scale }}>
              <iframe ref={frame} key={`${lang}-${view}-${drawn}`} title={`Preview of “${def.name}”`} src={`/${lang}${v.path}?preview=1&edit=${p.page}:${def.id}&view=${view}`} tabIndex={-1} style={{ width: full, height, transform: `scale(${scale})` }} />
            </div>
          </div>
        </>
      )}
    </div>
  )
}

/** Browser tab, Google result and shared link: these are drawn by other companies, so this is a close imitation. */
function BrowserMock(p: { title: string; description: string; host: string; icon?: string; share?: string }) {
  /* eslint-disable @next/next/no-img-element */
  return (
    <div className="bse__mock">
      <h4>Browser tab</h4>
      <div className="bse__tab">{p.icon ? <img src={p.icon} alt="" /> : <i aria-hidden="true">◯</i>}<span>{p.title}</span></div>
      <h4>Google result</h4>
      <div className="bse__goo"><small>{p.host}</small><b>{p.title}</b><p>{p.description}</p></div>
      <h4>Link shared in LINE or Facebook</h4>
      <div className="bse__share">{p.share ? <img src={p.share} alt="" /> : <span className="bse__nopic">No picture yet</span>}<div><small>{p.host}</small><b>{p.title}</b><p>{p.description}</p></div></div>
    </div>
  )
}
