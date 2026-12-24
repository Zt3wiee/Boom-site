'use client'
import React from 'react'

import { SUB_OPTIONS } from '@/lib/stations'

import { FilterSelect } from './FilterSelect'
import { useQueryFilter } from './useQueryFilter'

/** Status and Service dropdowns above the Projects list. */
export function WorkFilters() {
  const { get, set } = useQueryFilter()
  const status = get('draft', 'equals') === 'true' ? 'draft' : get('draft', 'not_equals') === 'true' ? 'live' : ''
  const service = get('sub', 'in') || get('sub', 'equals')

  return (
    <div className="boomfilters">
      <FilterSelect
        label="Status"
        allLabel="All projects"
        value={status}
        options={[
          { label: 'Live on the website', value: 'live' },
          { label: 'Draft (hidden)', value: 'draft' },
        ]}
        onChange={(v) =>
          set([
            { field: 'draft', op: 'equals', value: '' },
            ...(v === 'draft' ? [{ field: 'draft', op: 'equals', value: 'true' }] : v === 'live' ? [{ field: 'draft', op: 'not_equals', value: 'true' }] : []),
          ])
        }
      />
      <FilterSelect label="Service" allLabel="All services" value={service} options={SUB_OPTIONS} onChange={(v) => set([{ field: 'sub', op: 'in', value: v }])} />
      {(status || service) && (
        <button type="button" className="boomfilter__clear" onClick={() => set([{ field: 'draft', op: 'equals', value: '' }, { field: 'sub', op: 'in', value: '' }])}>
          Clear
        </button>
      )}
    </div>
  )
}
