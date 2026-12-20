/** The screens. A small union instead of a router library: three screens, no URLs to share. */
export type View =
  | { name: 'purchases' }
  | { name: 'customer'; customerId: string }
  | { name: 'purchase'; purchaseId: string };

export type Navigate = (view: View) => void;
