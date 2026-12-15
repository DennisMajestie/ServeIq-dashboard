import { BadgeTone } from '../../../ui/badge.component';

interface Outcome {
  readonly label: string;
  readonly tone: BadgeTone;
}

/** What the backend did with a provider's message, in plain words. */
export const OUTCOMES: Readonly<Record<string, Outcome>> = {
  settled: { label: 'Bill paid', tone: 'good' },
  already_paid: { label: 'Already paid', tone: 'neutral' },
  duplicate: { label: 'Repeat', tone: 'neutral' },
  ignored: { label: 'Nothing to do', tone: 'neutral' },
  no_bill: { label: 'No matching bill', tone: 'warn' },
  amount_mismatch: { label: 'Wrong amount', tone: 'warn' },
  rejected: { label: 'Rejected', tone: 'bad' },
  error: { label: 'Failed', tone: 'bad' },
};

export const SIGNATURES: Readonly<Record<string, string>> = {
  verified: 'Genuine',
  invalid: 'Not genuine',
  unverifiable: 'Could not check',
  'not-configured': 'Not set up',
  simulated: 'Test',
};

export function outcomeOf(outcome: string): Outcome {
  return OUTCOMES[outcome] ?? { label: outcome, tone: 'neutral' };
}

const NAMES: Readonly<Record<string, string>> = {
  paystack: 'Paystack',
  monnify: 'Monnify',
  opay: 'OPay',
  moniepoint: 'Moniepoint',
  monniepoint: 'Moniepoint',
};

/** "checkout-opay" is a guest paying online; "opay" is a transfer or card machine. */
export function providerName(provider: string): string {
  const online = provider.startsWith('checkout-');
  const key = online ? provider.slice('checkout-'.length) : provider;
  return (NAMES[key] ?? key) + (online ? ' online payment' : '');
}
