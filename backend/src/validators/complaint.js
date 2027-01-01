import { AppError } from '../utils/AppError.js';

// Keep these in step with the lists in src/pages/user/Complaints.jsx.
const CATEGORIES = ['UPI Fraud', 'Unauthorized Transaction', 'Phishing', 'Fake Payment Request', 'Other'];
const PAYMENT_METHODS = ['UPI', 'IMPS', 'NEFT', 'RTGS', 'Card', 'Other'];
const BANKS = ['State Bank of India', 'HDFC Bank', 'ICICI Bank', 'Axis Bank', 'Paytm', 'PhonePe', 'Google Pay', 'Other'];

const invalid = (message) => new AppError(400, 'VALIDATION_ERROR', message);

// Returns trimmed text, or null when an optional field is left out.
function text(value, label, max, required = false) {
  if (value != null && typeof value !== 'string') throw invalid(`${label} must be text.`);
  const result = (value ?? '').trim();
  if (result.includes('\u0000')) throw invalid(`${label} contains an invalid character.`);
  if (required && !result) throw invalid(`${label} is required.`);
  if (result.length > max) throw invalid(`${label} can be up to ${max} characters.`);
  return result || null;
}

function choice(value, label, options) {
  const result = text(value, label, 100);
  if (result && !options.includes(result)) throw invalid(`Choose a valid ${label.toLowerCase()}.`);
  return result;
}

const todayInIndia = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());

function date(value, label, required = false) {
  const result = text(value, label, 10, required);
  if (!result) return null;
  const parsed = new Date(`${result}T00:00:00Z`);
  // The round trip rejects dates such as 2026-02-30.
  if (!/^\d{4}-\d{2}-\d{2}$/.test(result) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== result || result < '1900-01-01') {
    throw invalid(`${label} must be a real date (YYYY-MM-DD).`);
  }
  if (result > todayInIndia()) throw invalid(`${label} cannot be in the future.`);
  return result;
}

function upiId(value) {
  const result = text(value, 'Recipient UPI ID', 100);
  if (result && !/^[\w.-]+@[A-Za-z][A-Za-z0-9.-]*$/.test(result)) throw invalid('Recipient UPI ID must look like name@bank.');
  return result;
}

function amount(value) {
  // A JSON number, above zero, with at most 2 decimals, that fits NUMERIC(14,2).
  if (typeof value !== 'number' || !(value > 0) || !/^\d{1,12}(\.\d{1,2})?$/.test(String(value))) {
    throw invalid('Amount must be a positive number in rupees with at most 2 decimals.');
  }
  return String(value);
}

// Only the fields listed here are read, so a client cannot set the owner, status or investigator.
export function checkComplaint(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw invalid('Send the complaint as a JSON object.');
  return {
    title: text(body.title, 'Title', 200, true),
    description: text(body.description, 'Description', 5000, true),
    amount: amount(body.amount),
    incidentDate: date(body.incidentDate, 'Incident date', true),
    category: choice(body.category, 'Category', CATEGORIES),
    transactionId: text(body.transactionId, 'Transaction ID', 100),
    transactionDate: date(body.transactionDate, 'Transaction date'),
    paymentMethod: choice(body.paymentMethod, 'Payment method', PAYMENT_METHODS),
    // "bank" and "recipient" are the older field names, still accepted.
    bankName: choice(body.bankName ?? body.bank, 'Bank', BANKS),
    recipient: text(body.recipient, 'Recipient', 200),
    recipientName: text(body.recipientName, 'Recipient name', 200),
    recipientUPIId: upiId(body.recipientUPIId),
    recipientAccountDetails: text(body.recipientAccountDetails, 'Recipient account details', 200),
  };
}
