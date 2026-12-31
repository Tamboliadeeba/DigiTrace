import { useConnectionStatus } from './hooks';

export default function ConnectionStatus() {
  const status = useConnectionStatus();
  return (
    <small role="status" style={{ color: status === 'CONNECTED' ? '#27C5F5' : '#F5C84C' }}>
      ● {status.toLowerCase()}
    </small>
  );
}
