import { redirect } from 'next/navigation'

/** The standard list screen is replaced by the cards in the page editor. */
export default function WorkList() {
  redirect('/admin/page-text/work')
}
