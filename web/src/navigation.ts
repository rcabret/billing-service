import { useEffect, useState } from 'react';
import { isUuid } from './format';

/**
 * The screens and their URLs. A small hand-rolled router instead of a library: three routes,
 * and every screen navigates through `navigate(view)`, so only this file knows about URLs.
 *   /                    purchases
 *   /customers/:id       customer
 *   /purchases/:id       purchase
 */
export type View =
  | { name: 'purchases' }
  | { name: 'customer'; customerId: string }
  | { name: 'purchase'; purchaseId: string };

export type Navigate = (view: View) => void;

export function viewToPath(view: View): string {
  switch (view.name) {
    case 'purchases':
      return '/';
    case 'customer':
      return `/customers/${view.customerId}`;
    case 'purchase':
      return `/purchases/${view.purchaseId}`;
  }
}

/** Unknown or malformed URLs fall back to the purchases list. */
export function pathToView(path: string): View {
  const [, section, id = '', ...rest] = path.split('/');
  if (rest.length === 0 && isUuid(id)) {
    if (section === 'customers') return { name: 'customer', customerId: id };
    if (section === 'purchases') return { name: 'purchase', purchaseId: id };
  }
  return { name: 'purchases' };
}

/** The current view, kept in sync with the address bar and the back/forward buttons. */
export function useView(): [View, Navigate] {
  const [view, setView] = useState(() => pathToView(window.location.pathname));

  useEffect(() => {
    const onPopState = (): void => setView(pathToView(window.location.pathname));
    window.addEventListener('popstate', onPopState);
    return (): void => window.removeEventListener('popstate', onPopState);
  }, []);

  function navigate(next: View): void {
    window.history.pushState(null, '', viewToPath(next));
    setView(next);
    window.scrollTo(0, 0);
  }

  return [view, navigate];
}
