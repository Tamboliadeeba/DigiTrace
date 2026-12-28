/* For projects that use react-router-dom. */
import React from 'react';
import { useNavigate } from 'react-router-dom';
import InvestigationReportsPage from './InvestigationReportsPage';

export default function InvestigationReportsRoute(props) {
  const navigate = useNavigate();
  return <InvestigationReportsPage {...props} onNavigate={navigate} />;
}
