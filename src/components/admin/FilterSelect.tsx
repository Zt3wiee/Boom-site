'use client'
import React from 'react'

export function FilterSelect(p: {
  label: string
  value: string
  onChange: (v: string) => void
  options: { label: string; value: string }[]
  allLabel: string
}) {
  return (
    <label className="boomfilter">
      <span>{p.label}</span>
      <select value={p.value} onChange={(e) => p.onChange(e.target.value)}>
        <option value="">{p.allLabel}</option>
        {p.options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  )
}
