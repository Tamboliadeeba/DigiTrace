// All authentication SQL. Values are always passed as parameters.
export const insertUser = async (db, { name, email, passwordHash }) => (await db.query(
  'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING user_id', [name, email, passwordHash])).rows[0].user_id;

export const findUser = async (db, email) => (await db.query(
  'SELECT user_id AS id, name, password_hash FROM users WHERE email = $1', [email])).rows[0];

export const findInvestigator = async (db, investigatorId) => (await db.query(
  'SELECT investigator_id AS id, name, password_hash FROM investigators WHERE investigator_id = $1', [investigatorId])).rows[0];

export const insertInvestigator = (db, { investigatorId, name, passwordHash }) => db.query(
  'INSERT INTO investigators (investigator_id, name, password_hash) VALUES ($1, $2, $3)', [investigatorId, name, passwordHash]);
