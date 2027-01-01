import { date } from './format.js';

// Payment rows shown on every complaint detail screen. Missing values appear as "—".
export const paymentItems = (c) => [
  ['Bank Name', c.bankName],
  ['Payment Method', c.paymentMethod],
  ['Recipient Name', c.recipientName],
  // "recipient" holds what older complaints saved in the single combined field.
  ['Recipient UPI ID / Account', [c.recipientUPIId, c.recipientAccountDetails, c.recipient].filter(Boolean).join(' · ') || null],
  ['Transaction Date', date(c.transactionDate)],
];
