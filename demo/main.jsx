import React from 'react';
import { createRoot } from 'react-dom/client';
import Page from '../frontend/src/features/mule-detection';

// Demo sign-in with a fake, unsigned token. For the mock server only.
localStorage.setItem('token', `x.${btoa(JSON.stringify({ investigatorId: 'DEMO-INV', role: 'investigator' }))}.x`);
createRoot(document.getElementById('root')).render(
  <Page onNavigate={(p) => alert(`Demo: your app would open ${p}`)} />);
