// Wraps Phase 14 generateAlerts so events are published only after it commits.
// insertNotifications(client, alert) saves rows with that client and returns [{ investigatorId, notificationId }]
async function generateAlertsLive({ generateAlerts, pool, run, insertNotifications, realtime }) {
  const alerts = [], notes = [];
  const outcome = await generateAlerts(pool, run, async (client, alert) => {
    notes.push(...await insertNotifications(client, alert));
    alerts.push(alert);
  });
  if (outcome.ok) {
    for (const a of alerts) realtime.toInvestigators('alert:new', { alertId: a.id, severity: a.severity, alertType: a.alertType });
    for (const n of notes) realtime.toInvestigator(n.investigatorId, 'notification:new', { notificationId: n.notificationId });
  }
  return outcome;
}
module.exports = { generateAlertsLive };
