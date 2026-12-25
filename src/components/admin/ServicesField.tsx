'use client'
import { SelectInput, useField, useFormFields } from '@payloadcms/ui'
import React, { useEffect, useState } from 'react'

import { servicesOf } from '@/lib/stations'

/** Technical project screen (super admins): the services of the project's own website, with the ones owners added. */
export function ServicesField({ path, field }: { path: string; field: { admin?: { description?: unknown } } }) {
  const { value, setValue, showError } = useField<string[]>({ path })
  const tenant = useFormFields(([f]) => f?.tenant?.value) as number | string | { id: number | string } | undefined
  const id = tenant && typeof tenant === 'object' ? tenant.id : tenant
  const [rows, setRows] = useState<[string, string][]>([])
  useEffect(() => {
    if (!id) return
    let on = true
    const q = new URLSearchParams({ 'where[tenant][equals]': String(id), 'where[key][like]': 'subs.', limit: '500', depth: '0', locale: 'en', sort: 'order' })
    fetch(`/api/site-strings?${q}`, { credentials: 'include' })
      .then((r) => r.json())
      .then((j: { docs?: { key: string; text?: string | null }[] }) => on && setRows((j.docs ?? []).map((d) => [d.key, d.text ?? ''])))
      .catch(() => undefined)
    return () => { on = false }
  }, [id])
  return (
    <SelectInput path={path} name={path} label="Services" required hasMany showError={showError} value={value ?? []}
      description={typeof field?.admin?.description === 'string' ? field.admin.description : undefined}
      options={servicesOf(new Map(rows)).map((s) => ({ label: `${s.name} (${s.station})`, value: s.key }))}
      onChange={(o) => setValue((Array.isArray(o) ? o : o ? [o] : []).map((x) => String(x.value)))} />
  )
}
