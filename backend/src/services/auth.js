import jwt from 'jsonwebtoken';
import { findInvestigator, findUser, insertInvestigator, insertUser } from '../repositories/accounts.js';
import { hashPassword, verifyPassword } from '../utils/password.js';
import { checkName, checkNewPassword, tooLong } from '../validators/auth.js';
import { AppError } from '../utils/AppError.js';

const DUPLICATE = '23505'; // PostgreSQL unique violation
// Compared against when no account exists, so both cases take about as long.
const dummyHash = hashPassword('no-such-account-1');

export async function register(db, { name, email, password }) {
  try {
    return { userId: await insertUser(db, { name, email, passwordHash: await hashPassword(password) }) };
  } catch (err) {
    if (err.code === DUPLICATE) throw new AppError(409, 'EMAIL_TAKEN', 'This email is already registered.');
    throw err;
  }
}

export async function login(db, config, { email, investigatorId, password }) {
  const role = investigatorId ? 'investigator' : 'user';
  const account = investigatorId ? await findInvestigator(db, investigatorId) : await findUser(db, email);
  const matches = await verifyPassword(password, account?.password_hash ?? await dummyHash);
  if (!account || !matches || tooLong(password)) throw new AppError(401, 'INVALID_CREDENTIALS', 'Incorrect login details.');
  const token = jwt.sign({ role }, config.jwtSecret, { algorithm: 'HS256', subject: account.id, expiresIn: config.jwtExpiresIn });
  return { token, role, name: account.name };
}

// Used only by the provisioning script. There is no HTTP route for this.
export async function createInvestigator(db, input) {
  const investigatorId = String(input.investigatorId ?? '').trim().toUpperCase();
  if (!/^[A-Z0-9_-]{3,32}$/.test(investigatorId)) throw new AppError(400, 'VALIDATION_ERROR', 'Investigator ID needs 3 to 32 letters, numbers, - or _.');
  const name = checkName(input.name);
  const passwordHash = await hashPassword(checkNewPassword(input.password));
  try {
    await insertInvestigator(db, { investigatorId, name, passwordHash });
  } catch (err) {
    if (err.code === DUPLICATE) throw new AppError(409, 'ID_TAKEN', 'This investigator ID already exists.');
    throw err;
  }
  return investigatorId;
}
