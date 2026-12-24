import React from 'react'

import type { Door as DoorDoc } from '@/payload-types'

import { DoorEffects } from './DoorEffects'
import { markSvg } from './markSvg'
import './door.css'

const FONTS =
  'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&family=IBM+Plex+Sans:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500&family=Noto+Sans+TC:wght@400;700&family=Noto+Sans+Khmer:wght@400;600&display=swap'

export function Door({ door }: { door: DoorDoc }) {
  return (
    <div className="door-root">
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <link rel="stylesheet" href={FONTS} />
      <main>
        <div className="rig">
          <div className="mark" role="img" aria-label="BOOM" dangerouslySetInnerHTML={{ __html: markSvg }} />
          <div className="labels">
            {(door.doors ?? []).map((d) => (
              <div className={`door door-${d.mark}`} key={d.id}>
                <p className="hi">{d.greeting}</p>
                {d.greetingEn && <p className="en">{d.greetingEn}</p>}
                <span className="pl">{d.place}</span>
                <div className="firms">
                  {(d.firms ?? []).map((f) => (
                    <div className="firm" key={f.id}>
                      <span className="nm">{f.name}</span>
                      <span className="lg">
                        {(f.links ?? []).map((l) => (
                          <a href={l.url} key={l.id} aria-label={`${f.name} — ${l.label}`}>
                            {l.label}
                          </a>
                        ))}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>
      {(door.footer || door.footerEmphasis) && (
        <footer>
          <p className="same">
            {door.footer} {door.footerEmphasis && <b>{door.footerEmphasis}</b>}
          </p>
        </footer>
      )}
      <DoorEffects />
    </div>
  )
}
