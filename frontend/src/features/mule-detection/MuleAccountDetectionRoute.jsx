/* For projects that use react-router-dom. */
import React from 'react';
import { useNavigate } from 'react-router-dom';
import MuleAccountDetectionPage from './MuleAccountDetectionPage';

export default function MuleAccountDetectionRoute(props) {
  const navigate = useNavigate();
  return <MuleAccountDetectionPage {...props} onNavigate={navigate} />;
}
