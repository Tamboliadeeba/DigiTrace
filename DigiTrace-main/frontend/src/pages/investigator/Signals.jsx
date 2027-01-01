// Alerts, fraud rules and model monitoring pages.
import { request, USE_MOCK } from '../../api/client.js';
import AlertsPage from './signals/AlertsPage.jsx';
import FraudRulesPage from './signals/FraudRulesPage.jsx';
import ModelMonitoringPage from './signals/ModelMonitoringPage.jsx';
import { createAlertsApi, mockAlertsApi } from './signals/alertsApi.js';
import { createRulesApi, mockRulesApi } from './signals/rulesApi.js';
import { createModelApi, mockModelApi } from './signals/modelApi.js';

// These pages call request(method, '/api/...'); the shared client adds the server address.
const send = (method, path, body) => request(path.replace(/^\/api/, ''), { method, body });

const alerts = USE_MOCK ? mockAlertsApi : createAlertsApi(send);
const rules = USE_MOCK ? mockRulesApi : createRulesApi(send);
const model = USE_MOCK ? mockModelApi : createModelApi(send);

export const RiskAlerts = () => <AlertsPage api={alerts} />;
export const FraudRules = () => <FraudRulesPage api={rules} />;
export const ModelMonitoring = () => <ModelMonitoringPage api={model} />;
