import { BoldFeature, FixedToolbarFeature, ItalicFeature, lexicalEditor, LinkFeature, OrderedListFeature, ParagraphFeature, UnorderedListFeature } from '@payloadcms/richtext-lexical'

/** Long write-ups: paragraphs, bold, italic, lists and links. No headings, colours or layout. */
export const writeUpEditor = lexicalEditor({
  features: [ParagraphFeature(), BoldFeature(), ItalicFeature(), UnorderedListFeature(), OrderedListFeature(), LinkFeature({ enabledCollections: [] }), FixedToolbarFeature()],
})
