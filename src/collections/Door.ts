import type { CollectionConfig } from 'payload'

import { docBackField, listBackSlot } from '../components/admin/adminSlots'

import { adminOnlyNav } from '../access/roles'

/** The chooser page on the main domain. One document per tenant (plugin `isGlobal`). */
export const Door: CollectionConfig = {
  slug: 'door',
  labels: { singular: 'Door page', plural: 'Door page' },
  admin: {
    components: { ...listBackSlot }, defaultColumns: ['title', 'updatedAt'], useAsTitle: 'title', group: 'Administration', hidden: adminOnlyNav },
  access: { read: () => true },
  fields: [
    docBackField('Door page', 'door'),
    { name: 'title', type: 'text', required: true, defaultValue: 'BOOM — Business Design · Taipei & Phnom Penh' },
    { name: 'description', type: 'textarea', defaultValue: 'A business design firm in Taipei and Phnom Penh. Choose where you are.' },
    {
      name: 'doors',
      type: 'array',
      minRows: 1,
      maxRows: 2,
      admin: { description: 'Each door lights up one eye of the logo: first = Taipei (blue), second = Phnom Penh (red).' },
      fields: [
        {
          name: 'mark',
          type: 'select',
          required: true,
          options: [
            { label: 'Taipei – blue eye', value: 'tw' },
            { label: 'Phnom Penh – red eye', value: 'kh' },
          ],
        },
        { name: 'greeting', type: 'text', required: true, admin: { description: 'Greeting in the local language' } },
        { name: 'greetingEn', type: 'text', label: 'Greeting (English)' },
        { name: 'place', type: 'text', required: true, admin: { description: 'e.g. 台北 · Taipei' } },
        {
          name: 'firms',
          type: 'array',
          minRows: 1,
          fields: [
            { name: 'name', type: 'text', required: true },
            {
              name: 'links',
              type: 'array',
              minRows: 1,
              fields: [
                { name: 'label', type: 'text', required: true, admin: { description: 'Language label, e.g. EN, 繁中, ខ្មែរ' } },
                { name: 'url', type: 'text', required: true },
              ],
            },
          ],
        },
      ],
    },
    { name: 'footer', type: 'text', label: 'Footer (plain part)' },
    { name: 'footerEmphasis', type: 'text', label: 'Footer (emphasised part)' },
  ],
}
