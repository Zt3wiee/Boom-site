import type { CollectionConfig } from 'payload'

import { docBackField, listBackSlot } from '../components/admin/adminSlots'

import { noSiteNav } from '../access/roles'

export const Media: CollectionConfig = {
  slug: 'media',
  labels: { singular: 'Image', plural: 'Images' },
  admin: {
    components: { ...listBackSlot }, defaultColumns: ['filename', 'alt', 'updatedAt'], group: 'Your website', hidden: noSiteNav },
  access: {
    read: () => true,
  },
  fields: [
    docBackField('Images', 'media'),
    {
      name: 'alt',
      type: 'text',
      required: true,
      admin: { description: 'Short description of the picture (for accessibility and search engines).' },
    },
  ],
  upload: true,
}
