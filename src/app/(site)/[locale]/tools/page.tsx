import type { Metadata } from 'next'

import { getTools, requireSite } from '@/tw/data'
import { Glyph, Page, STATION_GLYPH } from '@/tw/ui'

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { s } = await requireSite((await params).locale)
  return { title: s.siteTitle, description: s.siteDescription }
}

export default async function Tools({ params }: { params: Promise<{ locale: string }> }) {
  const { s, locale: lang } = await requireSite((await params).locale)
  const p = s.pages.tools
  const items = await getTools(lang)
  return (
    <Page lang={lang} s={s} page="tools" ask={p.cta}>
      <section id="tools" className="circle">
        <div className="wrap">
          <div className="eyebrow reveal">{p.eyebrow}</div>
          <h2 className="reveal">{p.title}</h2>
          <p className="lede reveal" style={{ marginTop: 26 }}>{p.lede}</p>

          <div className="tools">
            {items.map((it) => (
              <a className="tool reveal" key={it.slug} href={`/${lang}/tools/${it.slug}/`}>
                {it.station && <Glyph className="tool-gl" name={STATION_GLYPH[it.station]} />}
                <span className="tool-kind">{it.kind === 'note' ? p.kindNote : p.kindTool}</span>
                {it.kicker && <span className="tool-k">{it.kicker}</span>}
                <h3>{it.title}</h3>
                <p>{it.summary}</p>
                {it.pending && <span className="tool-wip">{p.wip}</span>}
              </a>
            ))}
          </div>

          {items.length === 0 && <p className="stub-note reveal">{p.empty}</p>}
        </div>
      </section>
    </Page>
  )
}
