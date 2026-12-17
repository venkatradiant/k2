import { useEffect } from 'react';

/** Sets the browser tab title (WCAG 2.4.2) for the current page. */
export function useDocumentTitle(title: string | undefined) {
  useEffect(() => {
    if (title) document.title = `${title} · KII Consulting.Inc`;
  }, [title]);
}
