import { redirect } from 'next/navigation'

/** The standard list screen is replaced by the cards in the page editor. */
export default function ToolsList() {
  redirect('/admin/page-text/tools')
}
