import type { CollectionConfig } from 'payload'

import { docBackField } from '../components/admin/adminSlots'
import { isSuperAdmin, noSiteNav } from '../access/roles'

import { stationConflict, SUB_OPTIONS } from '../lib/stations'

import { autoSlug } from '../lib/autoSlug'

/** Design settings: kept as they are, visible and editable for super admins only. */
const designOnly = {
  access: { create: ({ req }: { req: { user?: unknown } }) => isSuperAdmin(req.user as never), update: ({ req }: { req: { user?: unknown } }) => isSuperAdmin(req.user as never) },
  admin: { condition: (_: unknown, __: unknown, { user }: { user?: unknown }) => isSuperAdmin(user as never) },
}

export const Work: CollectionConfig = {
  slug: 'work',
  labels: { singular: 'Project', plural: 'Projects' },
  admin: {
    components: { views: { list: { Component: '@/components/admin/WorkList#default' } } },
    group: 'Your website',
    hidden: noSiteNav,
    useAsTitle: 'title',
    defaultColumns: ['title', 'client', 'date', 'draft', 'featured'],
  },
  access: {
    // visitors only ever see published cases; logged-in editors see drafts too
    read: ({ req }) => (req.user ? true : { draft: { equals: false } }),
  },
  fields: [
    docBackField('Projects', 'work'),
    {
      name: 'languageNote',
      type: 'ui',
      admin: {
        components: {
          Field: {
            path: '@/components/admin/ToolLanguageNote#ToolLanguageNote',
            clientProps: {
              collection: 'work',
              what: 'Name, summary and the story are written once per language; everything else is shared.',
              fields: [
                { path: 'title', label: 'Name' },
                { path: 'summary', label: 'Summary' },
                { path: 'story.arrived', label: 'Arrived with' },
                { path: 'story.real', label: 'The problem' },
                { path: 'story.made', label: 'What we made' },
                { path: 'story.outcome', label: 'What changed' },
              ],
            },
          },
        },
      },
    },
    { name: 'title', type: 'text', required: true, localized: true, label: 'Project name' },
    { name: 'client', type: 'text', label: 'Client' },
    {
      name: 'date',
      type: 'text',
      label: 'Year',
      admin: { description: 'Only the year is shown on the website (for example 2023).' },
      validate: (v: unknown) => (!v || /^\d{4}(-\d{2}(-\d{2})?)?$/.test(String(v)) ? true : 'Use 2023, 2023-09 or 2023-09-14'),
    },
    {
      name: 'sub',
      type: 'select',
      hasMany: true,
      required: true,
      label: 'Services',
      options: SUB_OPTIONS,
      admin: { description: 'Pick one or more. The station is taken from these, so they must all belong to the same station.' },
      validate: (v: unknown) => {
        const arr = Array.isArray(v) ? (v as string[]) : []
        if (!arr.length) return 'Pick at least one service'
        return stationConflict(arr) ?? true
      },
    },
    { name: 'cover', type: 'upload', relationTo: 'media', label: 'Cover picture', admin: { components: { Field: '@/components/admin/CoverField#CoverField' } } },
    {
      name: 'gallery',
      type: 'array',
      label: 'More pictures (on the project’s own page)',
      admin: { description: 'Optional. Visitors can click each picture to see it larger. Click “Add extra picture”, then choose or upload one.' },
      labels: { singular: 'extra picture', plural: 'extra pictures' },
      fields: [{ name: 'image', type: 'upload', relationTo: 'media', required: true, label: 'Picture' }],
    },
    { name: 'summary', type: 'text', localized: true, label: 'Short summary (shown on the card)' },
    {
      type: 'group',
      name: 'story',
      label: 'The story — three beats and a result',
      fields: [
        { name: 'arrived', type: 'textarea', localized: true, label: 'What they arrived with' },
        { name: 'real', type: 'textarea', localized: true, label: 'The problem they actually had' },
        { name: 'made', type: 'textarea', localized: true, label: 'What we made' },
        { name: 'outcome', type: 'textarea', localized: true, label: 'What changed' },
      ],
    },
    { name: 'draft', type: 'checkbox', defaultValue: true, label: 'Hide this project from the website', admin: { description: 'Tick to hide it, untick (and save) to show it. You can also use the Shown / Hidden switch on the Projects list.' } },
    {
      type: 'collapsible',
      label: 'More options (web address, live website link, “featured”, extra write-up)',
      admin: { initCollapsed: true },
      fields: [
        {
          name: 'slug',
          type: 'text',
          required: true,
          index: true,
          label: 'Web address',
          defaultValue: () => `new-project-${Math.random().toString(36).slice(2, 8)}`,
          hooks: { beforeValidate: [autoSlug('work', 'new-project-')] },
          admin: { description: 'Made from the project name automatically when you save. Change it only if you want a different web address (lowercase letters, numbers and dashes). Must be unique within the site.' },
        },
        { name: 'liveUrl', type: 'text', label: 'Link to the live website of this project' },
        { name: 'featured', type: 'checkbox', defaultValue: false, label: 'Featured' },
        { name: 'body', type: 'richText', localized: true, label: 'Extra write-up (optional)' },
        {
          type: 'row',
          fields: [
            { name: 'accent', type: 'text', defaultValue: '#004BEA', label: 'Card color 1', ...designOnly },
            { name: 'accentAlt', type: 'text', defaultValue: '#DD0D23', label: 'Card color 2', ...designOnly },
            { name: 'tint', type: 'text', defaultValue: '#FAF9F7', label: 'Background tint', ...designOnly },
          ],
        },
      ],
    },
  ],
}
