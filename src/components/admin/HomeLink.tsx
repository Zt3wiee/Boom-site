import Link from 'next/link'
import React from 'react'

import './dashboard.css'

/** "Home" entry at the top of the admin menu. */
export function HomeLink() {
  return (
    <Link className="boomhome" href="/admin">
      <span aria-hidden>⌂</span> Home
    </Link>
  )
}
