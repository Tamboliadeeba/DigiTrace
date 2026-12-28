// None of these exist in API Contract Draft v1. Turn one on ONLY after the backend
// implements it as described in API_GAP_REPORT.md.
export const SERVER = {
  account: false,        // GET/PUT /settings/account
  notifications: false,  // GET/PUT /settings/notifications
  dashboard: false,      // GET/PUT /settings/dashboard
  reset: false,          // POST /settings/reset
  security: false,       // GET /settings/security
  loginVerification: false,
  password: false,       // PUT /auth/password
  twoFactor: false,      // /auth/2fa/*
  sessions: false,       // /auth/sessions
  loginHistory: false,   // GET /auth/login-history
};

// Link to your privacy policy page, if you have one.
export const PRIVACY_POLICY_URL = '';
