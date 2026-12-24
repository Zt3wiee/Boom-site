import type { CollectionConfig, Field } from 'payload'

import { noSiteNav } from '../access/roles'

/** A picture slot: chosen from the Images library. Empty = the website keeps its built-in picture. */
const slot = (name: string, label: string, description: string): Field => ({
  name,
  type: 'upload',
  relationTo: 'media',
  label,
  admin: { description },
})

const aboutPhoto = slot('aboutPhoto', 'About page photo', 'Shown here for reference. Change it in the About page editor (About, then “The founder”), where you can preview it before publishing.')

/** The pictures of a website that are not part of a project: logo, About photo, browser icon, share picture.
    One document per website (plugin `isGlobal`). Pictures come from the existing Images library — "Upload new"
    in the picker adds to that same library. Leave a slot empty (or clear it) to use the built-in picture. */
export const SiteImages: CollectionConfig = {
  slug: 'site-images',
  labels: { singular: 'Website images', plural: 'Website images' },
  admin: {
    useAsTitle: 'label',
    group: 'Your website',
    hidden: noSiteNav,
    description:
      'Change the logo and the main pictures of the website. For each slot: click “Choose from existing” to pick a picture from your Images library, or “Create New” to upload a new one (it is added to the same library). Then press Save. Leave a slot empty to keep the original picture.',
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
    { ...aboutPhoto, access: { create: () => false, update: () => false } } as Field,
    slot('favicon', 'Browser tab icon (favicon)', 'The tiny icon shown in the browser tab. Use a square picture, at least 64 × 64. Empty = no custom icon.'),
    slot('shareImage', 'Share picture', 'The picture shown when someone shares a link to the website (WhatsApp, LINE, Facebook, LinkedIn …). Best size 1200 × 630. Empty = no picture.'),
  ],
}
