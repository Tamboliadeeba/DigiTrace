import { AppError } from '../utils/AppError.js';

const invalid = (message) => new AppError(400, 'VALIDATION_ERROR', message);
const text = (value) => (typeof value === 'string' ? value.trim() : '');
// bcrypt ignores everything after 72 bytes.
export const tooLong = (password) => Buffer.byteLength(password) > 72;

export function checkName(value) {
  const name = text(value);
  if (!name || name.length > 100) throw invalid('Enter your name (up to 100 characters).');
  return name;
}

export function checkNewPassword(value) {
  if (typeof value !== 'string' || value.length < 8 || tooLong(value) || !/\p{L}/u.test(value) || !/\d/.test(value)) {
    throw invalid('Password needs 8 to 72 characters, with at least one letter and one number.');
  }
  return value;
}

export function checkRegistration(body = {}) {
  const name = checkName(body.name);
  const email = text(body.email).toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw invalid('Enter a valid email address.');
  // Only these three fields are read, so a client cannot choose a role.
  return { name, email, password: checkNewPassword(body.password) };
}

export function checkLogin(body = {}) {
  const email = text(body.email).toLowerCase();
  const investigatorId = text(body.investigatorId).toUpperCase();
  const { password } = body;
  if (!!email === !!investigatorId) throw invalid('Send either email or investigatorId.');
  if (typeof password !== 'string' || !password) throw invalid('Enter your password.');
  return { email, investigatorId, password };
}
