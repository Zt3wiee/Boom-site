'use client'
import { useEffect } from 'react'

/** Runs only inside the page editor's preview frame: shows what is being typed, and tells the editor which text was clicked.
    Talks to the same address only. */
export function PreviewBridge() {
  useEffect(() => {
    const at = (k: string) => [...document.querySelectorAll<HTMLElement>('[data-k]')].filter((e) => e.dataset.k === k)
    const size = () => window.parent.postMessage({ boom: 'size', height: document.querySelector<HTMLElement>('main')?.scrollHeight ?? 0 }, window.location.origin)
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== window.parent || e.data?.boom !== 'show') return
      const { texts, photo, active } = e.data as { texts: Record<string, string>; photo?: string; active?: string }
      for (const [k, v] of Object.entries(texts)) at(k).forEach((el) => { if (el.textContent !== v) el.textContent = v })
      if (photo) at('photo').forEach((el) => el.setAttribute('src', photo))
      document.querySelectorAll('[data-k]').forEach((el) => el.classList.toggle('pv-on', (el as HTMLElement).dataset.k === active))
      size()
    }
    const onClick = (e: MouseEvent) => {
      e.preventDefault()
      e.stopPropagation()
      const t = e.target as HTMLElement
      const el = t.closest<HTMLElement>('[data-k]') ?? t.closest('.abt-thumb')?.querySelector<HTMLElement>('[data-k="photo"]')
      if (el) window.parent.postMessage({ boom: 'pick', key: el.dataset.k }, window.location.origin)
    }
    window.addEventListener('message', onMessage)
    window.addEventListener('click', onClick, true)
    const ro = new ResizeObserver(size)
    const main = document.querySelector('main')
    if (main) ro.observe(main)
    window.parent.postMessage({ boom: 'ready' }, window.location.origin)
    return () => { window.removeEventListener('message', onMessage); window.removeEventListener('click', onClick, true); ro.disconnect() }
  }, [])
  return (
    <style>{`
      header,#rail,#railLabel,#mbelt,footer,nextjs-portal,.deco{display:none!important}
      html,body{overflow:hidden!important;padding:0!important;min-height:0!important}
      main{margin:0!important;padding:0!important}
      .reveal,.abt-body p{opacity:1!important;transform:none!important;transition:none!important}
      #about{padding:56px 0!important;min-height:0!important}
      [data-k]{cursor:pointer;outline:2px solid transparent;outline-offset:4px;border-radius:2px}
      [data-k]:hover{outline-color:#8fb0ff}[data-k].pv-on{outline-color:#004BEA;background:rgba(0,75,234,.08)}
    `}</style>
  )
}

export function PreviewBanner({ drafts }: { drafts: number }) {
  return (
    <div role="status" style={{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 9999, background: '#004BEA', color: '#fff', padding: '12px 20px', textAlign: 'center', fontWeight: 600, fontSize: 15 }}>
      Preview. {drafts ? `Includes ${drafts} unpublished ${drafts === 1 ? 'section' : 'sections'}. Visitors can’t see ${drafts === 1 ? 'it' : 'them'} yet.` : 'There are no unpublished changes on this page.'}
    </div>
  )
}
