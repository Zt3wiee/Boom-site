'use client'
import React, { useEffect, useRef } from 'react'

import { SVG } from '@/tw/svgs'

/** The BOOM mark of the website, recolored to follow the admin theme (dark on light, light on dark). */
const themed = SVG.markSolid
  .replace(/rgb\(13\.699341%, 9\.399414%, 8\.198547%\)/g, 'currentColor')
  .replace(/rgb\(100%, 100%, 100%\)/g, 'var(--theme-bg, #fff)')
  .replace(/ width="[\d.]+" height="[\d.]+"/, ' width="100%" height="100%"')

export function BoomMark({ height, width, fitParent }: { height?: number; width?: number; fitParent?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    // The admin puts its icon in a tiny 18px box that clips it; let the (wider) BOOM mark use its own size.
    const box = ref.current?.parentElement
    if (fitParent && box) {
      box.style.width = 'auto'
      box.style.height = 'auto'
      box.style.overflow = 'visible'
    }
  }, [fitParent])
  return (
    <span
      ref={ref}
      role="img"
      aria-label="BOOM"
      style={{ display: 'inline-block', height, width, aspectRatio: '181.058 / 106.776', color: 'var(--theme-text, #111)', lineHeight: 0 }}
      dangerouslySetInnerHTML={{ __html: themed }}
    />
  )
}

/** Small mark: top bar of the admin. */
export function AdminIcon() {
  return <BoomMark width={44} fitParent />
}

/** Larger mark: the login page. */
export function AdminLogo() {
  return <BoomMark height={72} />
}
