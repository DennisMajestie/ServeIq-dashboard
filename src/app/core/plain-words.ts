/** What staff read for each tab status. */
export function tabStatusWord(status: string | null | undefined): string {
  switch (String(status ?? '').toLowerCase()) {
    case 'open':
      return 'Open';
    case 'billed':
      return 'Bill issued';
    case 'paid':
      return 'Paid';
    case 'voided':
      return 'Cancelled';
    default:
      return status || '—';
  }
}

/** A short code staff can read out, never a full database id. */
export function shortCode(id: string | null | undefined): string {
  return (id ?? '').slice(0, 8).toUpperCase();
}

/** How a bill was paid. */
export function paymentMethodWord(method: string | null | undefined): string {
  const words: Record<string, string> = {
    cash: 'Cash',
    card: 'Card',
    pos: 'Card machine',
    transfer: 'Bank transfer',
    unknown: 'Not recorded',
  };
  const key = String(method ?? 'unknown').toLowerCase();
  const text = words[key] ?? key.replaceAll('_', ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const ACTIVITY_WORDS: Record<string, string> = {
  login: 'Signed in',
  register: 'Created the account',
  password_reset: 'Changed a password',
  profile_updated: 'Updated a profile',
  staff_pin_reset: 'Reset a staff PIN',
  waiter_created: 'Added a waiter',
  supervisor_created: 'Added a supervisor',
  supervisor_deleted: 'Removed a supervisor',
  user_deactivated: 'Turned off a staff account',
  user_deleted: 'Removed a staff account',
  branch_deleted: 'Deleted a branch',
  'bill.paid': 'Took payment for a bill',
  'bill.discount': 'Gave a discount',
  'bill.discount_removed': 'Removed a discount',
  'customer.registered': 'Added a customer',
  'customer.updated': 'Updated a customer',
  'customer.consent_updated': 'Changed customer contact consent',
  'order.accept': 'Started preparing an order',
  'order.approve': 'Approved an order',
  'order.bump': 'Marked an order ready',
  'order.cancel': 'Cancelled an order',
  'order.confirm_pickup': 'Confirmed waiter pickup',
  'order.decline': 'Declined an order',
  'order.deliver': 'Marked an order delivered',
  'payment.online_stopped': 'Stopped an online payment',
  'payment.review_resolved': 'Settled a payment that needed checking',
  'payment_provider.saved': 'Changed online payment settings',
  'reward.applied': 'Used a guest reward',
  'admin.force_logout_user': 'ServeIQ signed a person out',
  'admin.impersonate': 'ServeIQ support opened the account',
};

/** What someone did, in words. Unknown codes are only tidied up. */
export function activityWord(action: string | null | undefined): string {
  const key = String(action ?? '').toLowerCase();
  const text = ACTIVITY_WORDS[key] ?? key.replace(/[._]+/g, ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}
