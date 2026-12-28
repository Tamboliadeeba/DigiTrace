// Only these fields can be edited. The backend must enforce the same list.
export const EDITABLE = [
  { key: 'fullName', label: 'Full Name' },
  { key: 'mobile', label: 'Mobile Number' },
  { key: 'officeLocation', label: 'Office Location' },
];

export function validateProfile(v) {
  const errors = {};
  if (!/^[\p{L}\p{M} .'-]{2,60}$/u.test(v.fullName.trim())) errors.fullName = 'Enter 2 to 60 letters.';
  const digits = v.mobile.replace(/[\s-]/g, '');
  if (digits && !/^\+?\d{10,14}$/.test(digits)) errors.mobile = 'Enter 10 to 14 digits, with an optional +.';
  if (v.officeLocation.length > 100) errors.officeLocation = 'Use 100 characters or fewer.';
  return errors;
}

// Assumed rules: the contract defines none. Match them to your backend.
export const PASSWORD_RULES = [
  ['At least 8 characters', (p) => p.length >= 8],
  ['An uppercase and a lowercase letter', (p) => /[a-z]/.test(p) && /[A-Z]/.test(p)],
  ['A number', (p) => /\d/.test(p)],
  ['A symbol', (p) => /[^A-Za-z0-9]/.test(p)],
];

export function validatePassword({ current, next, confirm }) {
  const errors = {};
  if (!current) errors.current = 'Enter your current password.';
  if (!PASSWORD_RULES.every(([, ok]) => ok(next))) errors.next = 'The new password does not meet the rules.';
  else if (next === current) errors.next = 'Use a password different from the current one.';
  if (confirm !== next) errors.confirm = 'Passwords do not match.';
  return errors;
}
