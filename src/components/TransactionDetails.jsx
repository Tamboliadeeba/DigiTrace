import Field from './Field.jsx';
import Section from './Section.jsx';
import { Card, Rupee, Calendar, Bank, User } from './Icons.jsx';

const METHODS = ['UPI', 'Debit Card', 'Credit Card', 'Net Banking', 'Wallet', 'Other'];
const BANKS = ['State Bank of India', 'HDFC Bank', 'ICICI Bank', 'Axis Bank', 'Paytm', 'PhonePe', 'Google Pay', 'Other'];

export default function TransactionDetails({ bind, today }) {
  return (
    <Section number="1" title="Transaction Details">
      <div className="grid">
        <Field {...bind('transactionId')} label="Transaction ID (Optional)" placeholder="Enter transaction ID" icon={<Card />} />
        <Field {...bind('transactionDate')} label="Transaction Date" type="date" max={today} icon={<Calendar />} unsaved />
        <Field {...bind('amount')} label="Transaction Amount (₹)" placeholder="Enter amount" type="number" min="1" step="0.01" inputMode="decimal" icon={<Rupee />} />
        <Field {...bind('paymentMethod')} label="Payment Method" as="select" options={METHODS} placeholder="Select payment method" icon={<Card />} unsaved />
        <Field {...bind('provider')} label="Bank / Payment Provider" as="select" options={BANKS} placeholder="Select bank / provider" icon={<Bank />} unsaved />
        <Field {...bind('recipient')} label="Recipient UPI ID / Account Reference (Optional)" placeholder="Enter UPI ID or account reference" icon={<User />} unsaved />
      </div>
    </Section>
  );
}
