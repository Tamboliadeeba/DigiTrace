import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import Mule from '../frontend/src/features/mule-detection';
import Reports from '../frontend/src/features/investigation-reports';

// Demo sign-in with a fake, unsigned token. For the mock server only.
localStorage.setItem('token', `x.${btoa(JSON.stringify({ investigatorId: 'DEMO-INV', role: 'investigator' }))}.x`);
if (!localStorage.getItem('digitrace.cases')) localStorage.setItem('digitrace.cases', JSON.stringify({ 'DS001|CMP001': 'CASE001' }));

function Demo() {
  const [page, setPage] = useState('reports');
  const go = (path) => {
    if (path.endsWith('/reports')) setPage('reports');
    else if (path.endsWith('/mule-detection')) setPage('mule');
    else alert(`Demo: your app would open ${path}`);
  };
  return page === 'mule' ? <Mule onNavigate={go} /> : <Reports onNavigate={go} />;
}
createRoot(document.getElementById('root')).render(<Demo />);
