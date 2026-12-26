'use client'
import { useEffect } from 'react'

/** Loads the original site.js (belt rail, chameleon cards, quiz, case reel, contact form) once the page is ready.
    Pages are plain <a> navigations, so it runs fresh on every page like the static site did. */
export function SiteScript() {
  useEffect(() => {
    // @ts-expect-error plain JS file, no types
    void import('./site.js')
    // @ts-expect-error plain JS file, no types
    void import('./motion.js')
  }, [])
  return null
}
