/* API Contract Draft v1 has NO profile, password or login-history endpoints,
   so every entry is null and the page makes no call for them.
   After your team adds them to the contract and backend, fill in the paths.
   Suggested values are in README.md. */
export const PROFILE_API = {
  profile: null,        // GET
  updateProfile: null,  // PATCH
  password: null,       // POST
  loginActivity: null,  // GET
  ...(typeof window !== 'undefined' && window.DIGITRACE_PROFILE_API), // demo only
};
