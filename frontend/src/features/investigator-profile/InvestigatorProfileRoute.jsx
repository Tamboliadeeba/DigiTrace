/* For projects that use react-router-dom. */
import React from 'react';
import { useNavigate } from 'react-router-dom';
import InvestigatorProfilePage from './InvestigatorProfilePage';

export default function InvestigatorProfileRoute(props) {
  const navigate = useNavigate();
  return <InvestigatorProfilePage {...props} onNavigate={navigate} />;
}
