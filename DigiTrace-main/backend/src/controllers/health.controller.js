import { sendSuccess } from '../utils/response.js';

export const getHealth = (config) => (req, res) => sendSuccess(res, {
  message: 'DigiTrace backend is running',
  data: { application: 'DigiTrace', status: 'running', environment: config.nodeEnv, timestamp: new Date().toISOString() },
});
