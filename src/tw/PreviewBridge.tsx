'use client'
import { useEffect } from 'react'

import { OPEN, readMark, unmark, WHOLE } from './previewMark'

type Show = { boom: 'show'; texts: Record<string, string>; active?: string; pictures?: { selector: string; url: string }[] }
const ATTRS = ['alt', 'aria-label', 'data-tpl', 'title']

/** Runs only inside the page editor's preview frame: keeps just the edited part of the real page on screen, shows what is
    being typed, and tells the editor which text was clicked. Talks to the same address only. */
export function PreviewBridge({ show, keys }: { page: string; section: string; show: string[]; keys: string[] }) {
  useEffect(() => {
    const w = window as unknown as { __pv?: { el: Element; attr: string; key: string }[] }
    const post = (m: object) => window.parent.postMessage(m, window.location.origin)
    const all = (sel: string) => [...document.querySelectorAll<HTMLElement>(sel)]
    const one = (sel: string) => document.querySelector<HTMLElement>(sel)

    /* 1. Turn the invisible marks into data-k attributes (once). */
    if (!w.__pv) {
      w.__pv = []
      const texts: Text[] = []
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
      while (walker.nextNode()) texts.push(walker.currentNode as Text)
      for (const t of texts) {
        const v = t.data
        const parent = t.parentElement
        if (!parent || unmark(v) === v || /^(SCRIPT|STYLE)$/.test(parent.tagName)) continue
        const parts = [...v.matchAll(WHOLE())]
        const rest = v.replace(WHOLE(), '')
        const open = rest.match(OPEN())
        if (open) { // one text spread over several elements: bold inside, or a client name in the middle
          parent.dataset.k = keys[readMark(open[1])]
          parent.dataset.spread = '1'
        }
        if (parts.length === 1 && !unmark(rest) && [...parent.childNodes].every((n) => n === t || n.nodeType === Node.COMMENT_NODE)) {
          parent.dataset.k = keys[readMark(parts[0][1])]
          t.data = parts[0][2]
        } else if (parts.length) {
          const bits: Node[] = []
          let pos = 0
          for (const m of parts) {
            if (m.index > pos) bits.push(document.createTextNode(unmark(v.slice(pos, m.index))))
            const span = document.createElement('span')
            span.dataset.k = keys[readMark(m[1])]
            span.textContent = m[2]
            bits.push(span)
            pos = m.index + m[0].length
          }
          if (pos < v.length) bits.push(document.createTextNode(unmark(v.slice(pos))))
          t.replaceWith(...bits)
        } else t.data = unmark(v)
      }
      for (const el of all('*')) for (const a of ATTRS) {
        const v = el.getAttribute(a)
        const m = v && [...v.matchAll(WHOLE())][0]
        if (m) { w.__pv.push({ el, attr: a, key: keys[readMark(m[1])] }); el.setAttribute(a, unmark(v)) }
      }
    }
    const attrs = w.__pv

    /* 2. Hide everything except the parts that belong to this section. */
    const keep = new Set<Element>(show.flatMap((sel) => all(sel)))
    const above = new Set<Element>()
    keep.forEach((k) => { for (let p = k.parentElement; p; p = p.parentElement) above.add(p) })
    const hide = (el: Element) => {
      for (const c of el.children) {
        if (keep.has(c) || /^(SCRIPT|STYLE|LINK)$/.test(c.tagName)) continue
        if (above.has(c)) hide(c)
        else c.classList.add('pv-hide')
      }
    }
    hide(document.body)
    document.documentElement.classList.add('pv-ready')

    const size = () => {
      let bottom = 0
      for (const k of keep) bottom = Math.max(bottom, k.getBoundingClientRect().bottom + window.scrollY)
      post({ boom: 'size', height: bottom ? Math.ceil(bottom + 28) : 0 })
    }
    const setText = (el: HTMLElement, key: string, v: string) => {
      if (el.dataset.spread && /\{c\}/.test(v)) {
        const n = String(all('.kin-card, .kin-list li').length)
        const [a, b] = v.replace('{n}', n).split('{c}')
        const link = el.querySelector('.kin-all')
        if (link) el.replaceChildren(a, link, b ?? '')
      } else if (el.dataset.spread) {
        const m = v.match(/^([^*]*)\*([^*]+)\*([\s\S]*)$/)
        const b = document.createElement('b')
        if (m) b.textContent = m[2]
        el.replaceChildren(...(m ? [m[1], b, m[3]] : [v]))
      } else if (el.textContent !== v) el.textContent = v
      // An empty text takes no room, just like on the website.
      const empty = !v.trim()
      el.classList.toggle('pv-empty', empty)
      const prev = el.previousElementSibling
      if (prev?.tagName === 'BR') prev.classList.toggle('pv-empty', empty)
    }
    /** Words the website only shows at certain moments: put them where they would appear. */
    const special = (texts: Record<string, string>, active: string) => {
      const put = (sel: string, key: string) => all(sel).forEach((el) => { el.dataset.k = key; setText(el, key, texts[key] ?? '') })
      if ('why.lede' in texts) {
        const steps = all('.qstep')
        steps.forEach((s) => s.classList.add('on'))
        put('#qres', /^why\.dx\./.test(active) ? active : (one('#qres')?.dataset.k ?? 'why.dx.0.0'))
        put('#qrx', /^why\.rx\./.test(active) ? active : (one('#qrx')?.dataset.k ?? 'why.rx.0'))
      }
      if ('voices.lede' in texts) all('.voice').forEach((v, i, l) => v.classList.toggle('pv-hide', i >= l.length / 2)) // the second half are copies for the slider
      if ('rail.hero' in texts) put('#railtext', /^rail\./.test(active) ? active : (one('#railtext')?.dataset.k ?? 'rail.hero'))
      if ('footer.fSend' in texts && one('#talkMsg')) {
        const k = /^footer\.f(Sending|Sent|Err)$/.test(active) ? active : ''
        if (k) put('#talkMsg', k)
        else { const el = one('#talkMsg')!; delete el.dataset.k; el.textContent = '' }
      }
      if ('pages.work.clientNote' in texts) {
        one('#workClient')!.hidden = !/^pages\.work\.client/.test(active)
        const el = one('#workClientK')!
        el.dataset.k = 'pages.work.clientNote'
        el.textContent = (texts['pages.work.clientNote'] ?? '').replace('{c}', active ? '7-teahouse' : '')
        one('#workEmpty')!.hidden = active !== 'pages.empty'
      }
    }
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== window.parent || e.data?.boom !== 'show') return
      const { texts, active = '', pictures } = e.data as Show
      all('[data-k]').forEach((el) => { const k = el.dataset.k as string; if (k in texts) setText(el, k, texts[k]) })
      attrs.forEach(({ el, attr, key }) => key in texts && el.setAttribute(attr, texts[key]))
      special(texts, active)
      for (const p of pictures ?? []) all(p.selector).forEach((el) => { if (el.getAttribute('src') !== p.url) el.setAttribute('src', p.url) })
      const hits = new Set<Element>([...all('[data-k]').filter((el) => el.dataset.k === active), ...attrs.filter((a) => a.key === active).map((a) => a.el)])
      all('.pv-on').forEach((el) => el.classList.toggle('pv-on', hits.has(el)))
      hits.forEach((el) => el.classList.add('pv-on'))
      const visible = [...hits].some((el) => [...keep].some((k) => k.contains(el)))
      post({ boom: 'found', key: active, visible, any: keep.size > 0 })
      size()
    }
    const onClick = (e: MouseEvent) => {
      e.preventDefault()
      e.stopPropagation()
      const t = e.target as HTMLElement
      const el = t.closest<HTMLElement>('[data-k]') ?? t.closest('a,button,label')?.querySelector<HTMLElement>('[data-k]')
      if (el) post({ boom: 'pick', key: el.dataset.k })
      else if (t.closest('.abt-thumb-btn, .mk-img')) post({ boom: 'pick', key: 'picture' })
    }
    const stop = (e: Event) => { e.preventDefault(); e.stopPropagation() }
    window.addEventListener('message', onMessage)
    window.addEventListener('click', onClick, true)
    window.addEventListener('submit', stop, true)
    const ro = new ResizeObserver(size)
    keep.forEach((k) => ro.observe(k))
    post({ boom: 'ready' })
    return () => { window.removeEventListener('message', onMessage); window.removeEventListener('click', onClick, true); window.removeEventListener('submit', stop, true); ro.disconnect() }
  }, [show, keys])
  return (
    <style>{`
      @view-transition{navigation:none}
      html:not(.pv-ready) body{opacity:0}
      .pv-hide,.pv-empty,nextjs-portal,.deco,#flymark,#wcur,#mbelt,#rail{display:none!important}
      html,body{overflow:hidden!important;padding:0!important;min-height:0!important;height:auto!important}
      body.wcur-hide-native{cursor:auto!important}
      main{margin:0!important;padding:0!important}
      *,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;transition:none!important}
      .reveal,.abt-body p{opacity:1!important;transform:none!important}
      body>header{position:static!important;padding-left:32px!important}
      #railLabel{position:static!important;transform:rotate(180deg)!important;width:auto!important;min-height:190px;padding:20px 0;align-items:center;font-size:20px!important}
      section{padding-top:48px!important;padding-bottom:30px!important}
      header .mk svg{opacity:1!important}
      .voice-track{transform:none!important;flex-wrap:wrap}
      #hero{min-height:0!important}
      footer#talk{padding:40px 0 20px!important}
      .foot-cols,.foot-base{margin-top:0!important}
      .qstep{display:block!important;margin-bottom:34px}
      .case-head{padding-top:30px!important}.case-bar{display:none!important}
      [data-k]{cursor:pointer;outline:2px solid transparent;outline-offset:4px;border-radius:2px}
      [data-k]:hover{outline-color:#8fb0ff}.pv-on{outline:3px solid #004BEA!important;outline-offset:4px;background-color:rgba(0,75,234,.1)}
    `}</style>
  )
}

export function PreviewBanner({ drafts, scrollTo }: { drafts: number; scrollTo: string | null }) {
  useEffect(() => {
    if (!scrollTo) return
    try { document.querySelector(scrollTo)?.scrollIntoView({ block: 'start' }) } catch { /* not a place on this page */ }
  }, [scrollTo])
  return (
    <div role="status" style={{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 9999, background: '#004BEA', color: '#fff', padding: '12px 20px', textAlign: 'center', fontWeight: 600, fontSize: 15 }}>
      Preview. {drafts ? `Your unpublished changes are shown here (${drafts} ${drafts === 1 ? 'draft' : 'drafts'} on the whole website). Visitors can’t see them yet.` : 'There are no unpublished changes.'}
    </div>
  )
}
