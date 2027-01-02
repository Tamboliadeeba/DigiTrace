// action: [category, description]. Add your own events here.
const list = (category, entries) => Object.fromEntries(Object.entries(entries).map(([a, d]) => [a, [category, d]]));
module.exports = {
  ...list('AUTHENTICATION', {
    'auth.login': 'Investigator login', 'auth.logout': 'Investigator logout', 'auth.jwt_failed': 'Authentication failed',
    'auth.access_denied': 'Unauthorised access attempt', 'auth.password_changed': 'Password change', 'auth.2fa': 'Two-factor authentication event',
    'auth.security_changed': 'Account security change',
  }),
  ...list('CASES', {
    'case.created': 'Case creation', 'case.updated': 'Case update', 'case.status_changed': 'Case status change',
    'case.assigned': 'Case assignment', 'case.remark_added': 'Investigator remark', 'case.closed': 'Case closure', 'case.reopened': 'Case reopening',
  }),
  ...list('COMPLAINTS', {
    'complaint.viewed': 'Complaint retrieval', 'complaint.status_changed': 'Complaint status update',
    'complaint.reviewed': 'Complaint review', 'complaint.action': 'Investigation action on complaint',
  }),
  ...list('EVIDENCE', {
    'evidence.uploaded': 'Evidence upload', 'evidence.accessed': 'Evidence access', 'evidence.updated': 'Evidence metadata update',
    'evidence.delete_attempted': 'Evidence deletion attempt', 'evidence.status_changed': 'Evidence processing status change',
  }),
  ...list('SETTINGS', {
    'account.profile_updated': 'Profile update', 'account.settings_updated': 'Settings change',
    'account.notifications_updated': 'Notification preference change', 'account.security_preferences_updated': 'Security preference change',
    'account.dashboard_updated': 'Dashboard customisation change', 'account.admin_operation': 'Account administration',
  }),
  ...list('SYSTEM', {
    'system.service_failure': 'Backend service failure', 'system.database_failure': 'Database connectivity failure',
    'system.api_error': 'API error', 'system.job_failed': 'Background job failure', 'system.config_changed': 'Configuration change',
    'export.completed': 'Data export', 'export.failed': 'Failed data export',
  }),
};
