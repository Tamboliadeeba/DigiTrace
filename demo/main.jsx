import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import Mule from '../frontend/src/features/mule-detection';
import Reports from '../frontend/src/features/investigation-reports';
import Profile from '../frontend/src/features/investigator-profile';

// Demo sign-in with a fake, unsigned token. For the mock server only.
localStorage.setItem('name', 'Demo Investigator');
localStorage.setItem('token', `x.${btoa(JSON.stringify({ investigatorId: 'DEMO-INV', role: 'investigator' }))}.x`);
if (!localStorage.getItem('digitrace.cases')) localStorage.setItem('digitrace.cases', JSON.stringify({ 'DS001|CMP001': 'CASE001' }));

const PAGES = { '/profile': Profile, '/reports': Reports, '/mule-detection': Mule };
function Demo() {
  const [page, setPage] = useState('/profile');
  const Page = PAGES[page];
  return <Page onNavigate={(path) => {
    const next = Object.keys(PAGES).find((k) => path.endsWith(k));
    if (next) setPage(next); else alert(`Demo: your app would open ${path}`);
  }} />;
}
createRoot(document.getElementById('root')).render(<Demo />);
