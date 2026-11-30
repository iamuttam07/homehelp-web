/** Sets the browser tab title; React moves the <title> into the document head. */
export function PageTitle({ title }: { title?: string }) {
  return <title>{title ? `${title} · HomeHelp` : 'HomeHelp · home services'}</title>
}
