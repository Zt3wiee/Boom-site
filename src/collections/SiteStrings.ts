import { APIError, type CollectionConfig } from 'payload'

import { docBackField, listBackSlot } from '../components/admin/adminSlots'

import { isSuperAdmin, noSiteNav } from '@/access/roles'
import { isLockedKey, isPageEditorKey } from '@/lib/pageSections'
import { PAGE_OPTIONS, classify } from '@/lib/siteStrings'
import { shortName } from '@/lib/siteStringLabels'

const developerOnly = { update: ({ req }: { req: { user?: unknown } }) => isSuperAdmin(req.user as never) }

/** Every piece of interface wording of a site, one row per string and one value per language.
    Editors find a row by page / section / search and change its text; the key is what the code looks up. */
export const SiteStrings: CollectionConfig = {
  slug: 'site-strings',
  labels: { singular: 'Website text', plural: 'Website text' },
  admin: {
    components: { ...listBackSlot, beforeListTable: ['@/components/admin/StringsFilters#StringsFilters'] },
    group: 'Your website',
    hidden: noSiteNav,
    useAsTitle: 'key',
    defaultColumns: ['page', 'friendlyName', 'text'],
    listSearchableFields: ['key', 'text'],
    description:
      'All wording on the site. Pick a Page (and Section) below, or search for a word, then click a row to edit it. Use the Language switch (top right) to edit English or Chinese.',
    pagination: { defaultLimit: 50 },
  },
  defaultSort: 'order',
  access: {
    read: () => true,
    // Rows mirror keys the code looks up, so only developers add or remove them; editors change text.
    create: ({ req }) => isSuperAdmin(req.user),
    delete: ({ req }) => isSuperAdmin(req.user),
  },
  hooks: {
    beforeChange: [
      /** About texts change through the About page editor (draft, publish, undo). Scripts without a user are not limited. */
      ({ data, originalDoc, req }) => {
        const key = (originalDoc?.key ?? data?.key) as string | undefined
        if (!req.user || req.context?.pageEditor || !isPageEditorKey(key)) return data
        if (isLockedKey(key) && isSuperAdmin(req.user)) return data
        throw new APIError('This text belongs to the About page. Please change it in the About page editor, where you can save a draft, preview and publish.', 403, undefined, true)
      },
      ({ data }) => {
        if (data?.key) Object.assign(data, classify(data.key))
        return data
      },
    ],
  },
  fields: [
    docBackField('Website text', 'site-strings'),
    {
      name: 'page',
      type: 'select',
      options: PAGE_OPTIONS,
      index: true,
      access: developerOnly,
      admin: { readOnly: true, description: 'Where this text appears.' },
    },
    { name: 'section', type: 'text', index: true, access: developerOnly, admin: { readOnly: true } },
    {
      name: 'englishReference',
      type: 'ui',
      admin: { components: { Field: '@/components/admin/EnglishReference#EnglishReference' } },
    },
    {
      name: 'text',
      type: 'textarea',
      localized: true,
      admin: { rows: 4, description: 'The wording shown on the site, in the language selected at the top right.' },
    },
    {
      name: 'friendlyName',
      type: 'text',
      label: 'Name',
      virtual: true, // computed from the key when read; nothing is stored
      admin: { readOnly: true, condition: () => false },
      hooks: { afterRead: [({ data }) => (data?.key ? shortName(data.key as string, data.page as string | undefined) : undefined)] },
    },
    { name: 'key', type: 'text', required: true, index: true, access: developerOnly, admin: { readOnly: true, description: 'Technical name used by the code. Do not change.' } },
    { name: 'order', type: 'number', defaultValue: 0, access: developerOnly, admin: { readOnly: true, position: 'sidebar' } },
    { name: 'note', type: 'textarea', admin: { position: 'sidebar', description: 'Optional hint for editors (where it shows, length limits).' } },
  ],
}
