import type { CollectionConfig } from 'payload'

/** Every interface string of a site (nav, headings, buttons, footer…), one document per site.
    Stored as one JSON object per language, mirroring the original `ui.ts`. */
export const SiteText: CollectionConfig = {
  slug: 'site-text',
  labels: { singular: 'Site text', plural: 'Site text' },
  admin: { useAsTitle: 'label', hidden: true, description: 'Old single-JSON editor. Replaced by Site strings.' },
  access: { read: () => true },
  fields: [
    { name: 'label', type: 'text', defaultValue: 'Site text' },
    {
      name: 'strings',
      type: 'json',
      localized: true,
      admin: { description: 'All interface wording for this language. Edit the values; keep the keys.' },
    },
  ],
}
