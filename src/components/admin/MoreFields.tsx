'use client'
import { RenderLexical } from '@payloadcms/richtext-lexical/client'
import React from 'react'

import { diffValues, type Id, type SectionDef, type SectionValues } from '@/lib/pageSections'

/** The parts of a project or tool that are not plain words: visibility, year, services, pictures, links, long text. */
export function MoreFields(p: {
  def: SectionDef; values: SectionValues; live: SectionValues; setMore: (name: string, v: unknown) => void
  pictures: Record<string, string>; locales: { code: string; label: string }[]; only?: string[]; bare?: boolean; onAddPicture: () => void
}) {
  const changed = new Set(diffValues(p.live, p.values).more)
  const fields = (p.def.more ?? []).filter((m) => (p.only ? p.only.includes(m.name) : m.name !== 'visible'))
  return fields.map((m) => {
    const v = p.values.more?.[m.name]
    const cls = changed.has(m.name) ? 'is-changed' : ''
    const gallery = m.type === 'gallery' ? ((v as Id[]) ?? []) : []
    const move = (i: number, by: number) => { const g = [...gallery]; const [x] = g.splice(i, 1); g.splice(i + by, 0, x); p.setMore(m.name, g) }
    return (
      <div className="bse__f" key={m.name}>
        {m.type !== 'switch' && !p.bare && <h3 id={`more-${m.name}-h`}>{m.label}</h3>}
        {m.type !== 'switch' && m.hint && <p>{m.hint}</p>}
        {m.type === 'switch' && (
          <>
            <label className="boomswitch bse__sw">
              <input type="checkbox" checked={!!v} onChange={(e) => p.setMore(m.name, e.target.checked)} />
              <span className="boomswitch__track" /><b>{m.label}</b>
            </label>
            {m.hint && <p>{m.hint}</p>}
          </>
        )}
        {(m.type === 'text' || m.type === 'year' || m.type === 'url') && (
          <div className={`bse__langs ${m.type === 'url' ? '' : 'is-one'}`}>
            <label><textarea aria-labelledby={`more-${m.name}-h`} id={`more-${m.name}`} rows={1} className={cls} value={String(v ?? '')} inputMode={m.type === 'year' ? 'numeric' : m.type === 'url' ? 'url' : 'text'} onChange={(e) => p.setMore(m.name, e.target.value.replace(/\n/g, ''))} /></label>
          </div>
        )}
        {m.type === 'select' && (
          <select aria-labelledby={`more-${m.name}-h`} id={`more-${m.name}`} className={`bse__sel ${cls}`} value={String(v ?? '')} onChange={(e) => p.setMore(m.name, e.target.value || null)}>
            {m.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        )}
        {m.type === 'services' && (
          <div className="bse__checks" role="group" aria-labelledby={`more-${m.name}-h`}>
            {m.options?.map((o) => {
              const list = (v as string[]) ?? []
              const station = (x: string) => m.options?.find((y) => y.value === x)?.label.match(/\(([^)]*)\)$/)?.[1]
              const on = list.includes(o.value)
              const other = !on && list.length > 0 && station(list[0]) !== station(o.value)
              return (
                <label key={o.value} className={other ? 'is-off' : ''} title={other ? 'Remove the ticks from the other station first' : undefined}>
                  <input type="checkbox" checked={on} disabled={other} onChange={() => p.setMore(m.name, on ? list.filter((x) => x !== o.value) : [...list, o.value])} /> {o.label}
                </label>
              )
            })}
          </div>
        )}
        {m.type === 'gallery' && (
          <>
            <ol className={`bse__gal ${cls}`}>
              {gallery.map((x, i) => (
                <li key={`${x}-${i}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.pictures[String(x)]} alt={`Picture ${i + 1}`} />
                  <span>
                    <button type="button" disabled={i === 0} aria-label={`Move picture ${i + 1} earlier`} onClick={() => move(i, -1)}>←</button>
                    <button type="button" disabled={i === gallery.length - 1} aria-label={`Move picture ${i + 1} later`} onClick={() => move(i, 1)}>→</button>
                    <button type="button" aria-label={`Remove picture ${i + 1}`} onClick={() => p.setMore(m.name, gallery.filter((_, n) => n !== i))}>Remove</button>
                  </span>
                </li>
              ))}
            </ol>
            <button type="button" className="bse__b" onClick={p.onAddPicture}>+ Add pictures</button>
          </>
        )}
        {m.type === 'rich' && p.locales.map((l) => {
          const name = `${m.name}.${l.code}`
          return (
            <div className="bse__rich" key={l.code}>
              <span>{l.label}</span>
              <RenderLexical name={`${m.name}_${l.code}`} label={false as never} path={`${m.name}_${l.code}`} schemaPath={`collection.${p.def.fields.some((f) => f.key === 'story.arrived') ? 'work' : 'tools'}.${m.name}`}
                initialValue={(p.values.more?.[name] ?? undefined) as never} value={(p.values.more?.[name] ?? undefined) as never} setValue={(x: unknown) => p.setMore(name, x ?? null)} />
            </div>
          )
        })}
      </div>
    )
  })
}
