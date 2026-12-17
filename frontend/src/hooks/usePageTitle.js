import { useEffect } from 'react'

export function usePageTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · CivicSense AI` : 'CivicSense AI'
  }, [title])
}
