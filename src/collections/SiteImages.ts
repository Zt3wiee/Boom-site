import type { CollectionConfig, Field } from 'payload'

import { adminOnlyNav } from '../access/roles'

/** A picture slot: chosen from the Images library. Empty = the website keeps its built-in picture. */
const slot = (name: string, label: string, description: string): Field => ({
  name,
  type: 'upload',
  relationTo: 'media',
  label,
  // Changed in the page editors (draft, publish, undo); shown here for reference.
  access: { create: () => false, update: () => false },
  admin: { description },
})

/** The pictures of a website that are not part of a project: logo, About photo, browser icon, share picture.
    One document per website (plugin `isGlobal`). Pictures come from the existing Images library — "Upload new"
    in the picker adds to that same library. Leave a slot empty (or clear it) to use the built-in picture. */
export const SiteImages: CollectionConfig = {
  slug: 'site-images',
  labels: { singular: 'Website images', plural: 'Website images' },
  admin: {
    useAsTitle: 'label',
    group: 'Your website',
    hidden: adminOnlyNav,
    description: 'For reference. These pictures are changed in the page editors: Header (logo), About (photo), Search & sharing (tab icon, share picture).',
    components: { beforeList: ['@/components/admin/BackLink#ListBack'] },
  },
  access: { read: () => true },
  fields: [
    {
      name: 'backToDashboard',
      type: 'ui',
      admin: { components: { Field: { path: '@/components/admin/DocBack#DocBack', clientProps: { href: '/admin', label: 'Back to dashboard' } } } },
    },
    { name: 'label', type: 'text', defaultValue: 'Website images', admin: { hidden: true } },
    slot('headerLogo', 'Logo (top of every page)', 'Replaces the small logo in the top-left corner. Use a transparent PNG or an SVG, wider than tall. Empty = the original BOOM mark. The big animated mark on the Home page stays as it is.'),
    slot('aboutPhoto', 'About page photo', 'The photo in “The founder” on the About page.'),
    slot('favicon', 'Browser tab icon (favicon)', 'The tiny icon shown in the browser tab. Use a square picture, at least 64 × 64. Empty = no custom icon.'),
    slot('shareImage', 'Share picture', 'The picture shown when someone shares a link to the website (WhatsApp, LINE, Facebook, LinkedIn …). Best size 1200 × 630. Empty = no picture.'),
  ],
}
