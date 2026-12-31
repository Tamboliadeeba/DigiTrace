'use strict';
const { HttpError } = require('./errors.cjs');

const ID = /^[A-Za-z0-9_-]{1,64}$/;
const STATUSES = ['OPEN', 'CLOSED'];
const MAX_REMARK = 2000;

function id(value, name) {
  if (typeof value !== 'string' || !ID.test(value)) {
    throw new HttpError(400, `A valid ${name} is required`);
  }
  return value;
}

function status(value) {
  if (!STATUSES.includes(value)) throw new HttpError(400, 'status must be OPEN or CLOSED');
  return value;
}

function object(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'A JSON object is required');
  }
  return body;
}

function remark(value) {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string' || value.includes('\u0000')) {
    throw new HttpError(400, 'remark must be text');
  }
  const trimmed = value.trim();
  if ([...trimmed].length > MAX_REMARK) {
    throw new HttpError(400, `remark cannot exceed ${MAX_REMARK} characters`);
  }
  return trimmed || null;
}

module.exports = { id, status, object, remark };
