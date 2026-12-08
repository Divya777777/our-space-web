// Denzyy Plus on the website: plan status, gift codes, partner seat. The server answers { status: 'off' } until
// billing is switched on (BILLING_ENABLED on the backend), so nothing here shows anything before launch.
type Api = <T>(path: string, body?: unknown, method?: string) => Promise<T>;
export type Billing = {
  status: 'off' | 'none' | 'trial' | 'plus' | 'expired';
  source?: 'trial' | 'gift' | 'subscription' | 'partner' | null; until?: number | null; ended?: number | null; renews?: boolean | null;
  trialDays?: number; from?: { id: string; name: string } | null; partner?: { id: string; name: string } | null;
  canAddPartner?: boolean; partnerChangeAfter?: number | null;
};
export const getBilling = (api: Api) => api<Billing>('/billing');
export const redeemCode = (api: Api, code: string) => api<Billing>('/billing/redeem', { code });
export const acceptPartner = (api: Api, token: string) => api<Billing>('/billing/partner/accept', { token });
export const partnerLink = (api: Api) => api<{ token: string; url: string; expiresAt: number }>('/billing/partner/link', {});
export const removePartner = (api: Api) => api<Billing>('/billing/partner', undefined, 'DELETE');
export const dayText = (ms?: number | null) => (ms ? new Date(ms).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }) : '');
/** One line about the plan, e.g. "Free trial until March 3". */
export function planLine(b: Billing) {
  if (b.status === 'trial') return `Free trial until ${dayText(b.until)}`;
  if (b.status === 'plus' && b.source === 'gift') return `Free Plus until ${dayText(b.until)}`;
  if (b.status === 'plus' && b.source === 'partner') return `Plus from ${b.from?.name || 'your person'}`;
  if (b.status === 'plus') return b.renews === false ? `Plus until ${dayText(b.until)}` : `Plus, renews ${dayText(b.until)}`;
  if (b.status === 'expired') return 'Your trial has ended';
  return '';
}
