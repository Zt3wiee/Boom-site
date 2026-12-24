import type { CollectionConfig } from 'payload'

import { adminOnlyNav, superAdminOnly } from '../access/roles'

import { autoSlug } from '../lib/autoSlug'
import { writeUpEditor } from '../lib/writeUpEditor'
import { STATIONS } from '../lib/stations'

/** Tools and frameworks. Ordered by usefulness, not date. Shown as cards in the CMS (see ToolsList). */
export const Tools: CollectionConfig = {
  slug: 'tools',
  labels: { singular: 'Tool', plural: 'Tools' },
  admin: {
    components: { views: { list: { Component: '@/components/admin/ToolsList#default' } } },
    group: 'Your website',
    hidden: adminOnlyNav,
    useAsTitle: 'title',
    defaultColumns: ['title', 'kind', 'station', 'order', 'draft'],
  },
  access: {
    read: ({ req }) => (req.user ? true : { draft: { equals: false } }),
    // Owners work in the page editor (src/lib/pageEditor.ts): they add, edit and hide there. This screen, and deleting, is for super admins.
    create: superAdminOnly,
    update: superAdminOnly,
    delete: superAdminOnly,
  },
  fields: [
    {
      name: 'backToList',
      type: 'ui',
      admin: { components: { Field: { path: '@/components/admin/DocBack#DocBack', clientProps: { href: '/admin/collections/tools', label: 'Back to tools' } } } },
    },
    { name: 'languageNote', type: 'ui', admin: { components: { Field: '@/components/admin/ToolLanguageNote#ToolLanguageNote' } } },
    { name: 'title', type: 'text', required: true, localized: true, label: 'Title', admin: { description: 'The name of the tool, shown on its card and at the top of its page.' } },
    { name: 'kicker', type: 'text', localized: true, label: 'Small label above the title', admin: { description: 'Optional. A few words, for example “A working instrument”.' } },
    { name: 'summary', type: 'textarea', required: true, localized: true, label: 'Short summary (shown on the card)', admin: { description: 'One or two sentences.' } },
    {
      name: 'kind',
      type: 'select',
      label: 'Type',
      defaultValue: 'tool',
      options: [
        { label: 'Tool (a finished instrument)', value: 'tool' },
        { label: 'Note (a thought still in progress)', value: 'note' },
      ],
    },
    { name: 'station', type: 'select', label: 'Station (decides the small icon on the card)', options: STATIONS.map((s) => ({ label: s.charAt(0).toUpperCase() + s.slice(1), value: s })) },
    { name: 'body', type: 'richText', localized: true, editor: writeUpEditor, label: 'The full write-up (the page that opens when someone clicks the card)' },
    { name: 'draft', type: 'checkbox', defaultValue: true, label: 'Hide this tool from the website', admin: { description: 'Tick to hide it. Untick (and save) to show it.' } },
    { name: 'pending', type: 'checkbox', defaultValue: false, label: 'Its full write-up is still coming', admin: { description: 'Shows a small “write-up coming” tag on the card.' } },
    {
      type: 'collapsible',
      label: 'More options (web address, order of the cards)',
      admin: { initCollapsed: true },
      fields: [
        {
          name: 'slug',
          type: 'text',
          required: true,
          index: true,
          label: 'Web address',
          defaultValue: () => `new-tool-${Math.random().toString(36).slice(2, 8)}`,
          hooks: { beforeValidate: [autoSlug('tools', 'new-tool-')] },
          admin: { description: 'Made from the title automatically when you save. Change it only if you want a different web address (lowercase letters, numbers and dashes).' },
        },
        { name: 'order', type: 'number', defaultValue: 99, label: 'Order of the cards', admin: { description: 'Smaller numbers come first (1, 2, 3…).' } },
      ],
    },
  ],
}
