import type { Metadata } from 'next'
import React from 'react'

import '@/tw/global.css'
import '@/tw/motion.css'
import { getSite, htmlLang, isLocale } from '@/tw/data'
import { PAGE_MOTION } from '@/tw/pageMotion'
import { PreviewBanner, PreviewBridge } from '@/tw/PreviewBridge'
import { SiteScript } from '@/tw/SiteScript'
import { BeltRail, MobileBelt, SiteHeader } from '@/tw/ui'

const FONTS = [
  'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&family=IBM+Plex+Sans:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500&family=Noto+Sans+TC:wght@400;500;700&display=swap',
  'https://fonts.googleapis.com/css2?family=Chiron+GoRound+TC:wght@700;900&display=swap',
]

/** Browser-tab icon and share picture chosen in the admin (pages add their own title and description). */
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const site = await getSite((await params).locale)
  const { favicon, shareImage } = site?.images ?? {}
  return {
    ...(favicon ? { icons: { icon: favicon } } : {}),
    ...(shareImage ? { openGraph: { images: [shareImage] }, twitter: { card: 'summary_large_image', images: [shareImage] } } : {}),
  }
}

/** Root layout of the Taiwan site (tw.boominno.com/{en|zh}/…). */
export default async function SiteLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params
  const lang = isLocale(locale) ? locale : 'en'
  const site = await getSite(locale)
  return (
    <html lang={htmlLang[lang]} data-lang={lang} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {FONTS.map((href) => <link key={href} href={href} rel="stylesheet" />)}
        <script dangerouslySetInnerHTML={{ __html: PAGE_MOTION }} />
      </head>
      <body suppressHydrationWarning>
        {site ? (
          <>
            <MobileBelt />
            <BeltRail s={site.s} />
            <SiteHeader lang={site.locale} s={site.s} logo={site.images.headerLogo} />
            {children}
            <SiteScript />
            {site.preview && (site.preview.edit ? <PreviewBridge {...site.preview.edit} /> : <PreviewBanner drafts={site.preview.drafts} scrollTo={site.preview.scrollTo} />)}
          </>
        ) : (
          children
        )}
      </body>
    </html>
  )
}
