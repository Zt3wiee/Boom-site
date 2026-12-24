import { APIError, type CollectionConfig } from 'payload'

import { docBackField, listBackSlot } from '../components/admin/adminSlots'

import { noSiteNav } from '../access/roles'
import { pictureUses } from '../lib/pictureUses'

export const Media: CollectionConfig = {
  slug: 'media',
  labels: { singular: 'Image', plural: 'Images' },
  admin: {
    components: { ...listBackSlot }, defaultColumns: ['filename', 'alt', 'updatedAt'], group: 'Your website', hidden: noSiteNav },
  access: {
    read: () => true,
  },
  hooks: {
    /** A picture that is on the website, or in a saved draft, cannot be deleted by accident. */
    beforeDelete: [
      async ({ id, req }) => {
        const uses = await pictureUses(req, id)
        if (uses.length) throw new APIError(`This picture is still used: ${uses.join(', ')}. Choose another picture there first, then delete this one.`, 409, undefined, true)
      },
    ],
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
