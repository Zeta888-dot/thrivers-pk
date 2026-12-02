'use client'

import Script from 'next/script'
import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'

const PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID

// Standard Meta (Facebook) Pixel base code. The stub is created here so later
// calls are queued even if the remote script is slow or blocked.
const pixelSnippet = `
!function(f,b,e,v,n,t,s)
{if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};
if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];
s.parentNode.insertBefore(t,s)}(window, document,'script',
'https://connect.facebook.net/en_US/fbevents.js');
window.fbq?.('init', ${JSON.stringify(PIXEL_ID ?? '')});
window.fbq?.('track', 'PageView');
`

export default function MetaPixel() {
  const pathname = usePathname()
  // Initial path is stored on first render; the first PageView comes from the
  // snippet above, so the effect fires only for real client-side route changes.
  const trackedPathRef = useRef(pathname)

  useEffect(() => {
    if (!PIXEL_ID) return
    if (trackedPathRef.current === pathname) return
    trackedPathRef.current = pathname
    try {
      window.fbq?.('track', 'PageView')
    } catch {
      // Tracking must never break the site.
    }
  }, [pathname])

  // No env var (e.g. local checkout without analytics) → render nothing.
  if (!PIXEL_ID) return null

  return (
    <>
      <Script
        id="meta-pixel"
        strategy="afterInteractive"
        dangerouslySetInnerHTML={{ __html: pixelSnippet }}
      />
      <noscript>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          height="1"
          width="1"
          style={{ display: 'none' }}
          alt=""
          src={`https://www.facebook.com/tr?id=${encodeURIComponent(PIXEL_ID)}&ev=PageView&noscript=1`}
        />
      </noscript>
    </>
  )
}
