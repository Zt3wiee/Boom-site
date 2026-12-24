import type { CollectionConfig } from 'payload'

const signedIn = ({ req }: { req: { user?: unknown } }) => Boolean(req.user)
const never = () => false

/** Unpublished changes of one section of a page. Written only by the page editor (src/lib/pageEditor.ts);
    the multi-tenant plugin limits reading to the websites a user belongs to. */
export const PageDrafts: CollectionConfig = {
  slug: 'page-drafts',
  admin: { hidden: true },
  access: { read: signedIn, create: never, update: never, delete: never },
  indexes: [{ fields: ['tenant', 'page', 'section'], unique: true }],
  fields: [
    { name: 'page', type: 'text', required: true },
    { name: 'section', type: 'text', required: true },
    { name: 'rev', type: 'number', required: true, admin: { description: 'Goes up with every save, so two people cannot overwrite each other.' } },
    { name: 'data', type: 'json', required: true },
    { name: 'base', type: 'json', required: true, admin: { description: 'The live version the draft started from.' } },
    { name: 'by', type: 'text' },
  ],
}

/** Every publish and undo, with the section before and after. Rows are only ever added. */
export const PageHistory: CollectionConfig = {
  slug: 'page-history',
  admin: { hidden: true },
  access: { read: signedIn, create: never, update: never, delete: never },
  fields: [
    { name: 'page', type: 'text', required: true, index: true },
    { name: 'section', type: 'text', required: true, index: true },
    { name: 'action', type: 'select', required: true, options: ['publish', 'undo'] },
    { name: 'before', type: 'json', required: true },
    { name: 'after', type: 'json', required: true },
    { name: 'by', type: 'text' },
  ],
}
