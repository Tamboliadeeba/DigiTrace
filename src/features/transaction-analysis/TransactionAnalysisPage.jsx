import { useLocation } from 'react-router-dom';
import { useEffect, useMemo, useRef, useState } from 'react';
import TransactionAnalysisHeader from './components/TransactionAnalysisHeader';
import TransactionAnalysisHero from './components/TransactionAnalysisHero';
import TransactionStatistics from './components/TransactionStatistics';
import TransactionFilters from './components/TransactionFilters';
import TransactionActivityChart from './components/TransactionActivityChart';
import TransactionVolumeChart from './components/TransactionVolumeChart';
import AccountRiskDistribution from './components/AccountRiskDistribution';
import SuspiciousTransactions from './components/SuspiciousTransactions';
import TransactionDetails from './components/TransactionDetails';
import DatasetUpload from './components/DatasetUpload';
import { NotificationsProvider } from './hooks/useNotifications';
import { useDataset } from './hooks/useDataset';
import { getPrefs } from '../shared/preferences';
import { EMPTY_FILTERS, filterEdges, involves, riskMap, totalAmount } from './utils/transactions';
import logo from './assets/logo.png';
import './styles.css';

export default function TransactionAnalysisPage({ onToggleSidebar }) {
  const dataset = useDataset();
  const location = useLocation();
  const [filters, setFilters] = useState(() => ({ ...EMPTY_FILTERS, query: location.state?.query || '' }));
  const display = getPrefs().analyticsDisplay;
  const [selected, setSelected] = useState(null);
  const [showAll, setShowAll] = useState(false);
  const details = useRef(null);
  const { graph, datasetId } = dataset;

  useEffect(() => setSelected(null), [datasetId, graph]);

  const risks = useMemo(() => riskMap(graph?.nodes), [graph]);
  const filtered = useMemo(() => filterEdges(graph?.edges || [], risks, filters), [graph, risks, filters]);
  const riskFiltered = filters.risk !== 'All';
  const rows = useMemo(
    () => filtered
      .filter((e) => riskFiltered || showAll || involves(e, risks, ['HIGH', 'MEDIUM']))
      .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp)),
    [filtered, risks, riskFiltered, showAll],
  );

  const emptyText = dataset.loading
    ? (dataset.status === 'PROCESSING' ? 'Analysis in progress…' : 'Loading…')
    : !datasetId ? 'Upload a transaction CSV to begin.'
      : !graph ? 'Transaction data is unavailable.'
        : 'No transactions match the current selection.';

  const view = (edge) => {
    setSelected(edge);
    if (window.innerWidth < 1200) setTimeout(() => details.current?.scrollIntoView({ behavior: 'smooth' }), 0);
  };

  return (
    <NotificationsProvider>
      <div className="dt-page">
        <TransactionAnalysisHeader query={filters.query} onToggleSidebar={onToggleSidebar}
          onSearch={(query) => setFilters((f) => ({ ...f, query }))} />
        <main className="dt-main">
          <TransactionAnalysisHero />
          <DatasetUpload dataset={dataset} />
          <TransactionStatistics loading={dataset.loading} total={graph ? graph.edges.length : null}
            flagged={dataset.flaggedAccounts} amount={graph ? totalAmount(graph.edges) : null} highRisk={dataset.highRisk} />
          <TransactionFilters onApply={(f) => setFilters((old) => ({ ...old, ...f }))} />
          <div className="dt-grid">
            {display !== 'tables' && (
              <>
                <TransactionActivityChart edges={filtered} risks={risks} emptyText={emptyText} />
                <div className="dt-side">
                  <TransactionVolumeChart edges={filtered} emptyText={emptyText} />
                  <AccountRiskDistribution nodes={graph?.nodes} emptyText={emptyText} />
                </div>
              </>
            )}
            {display !== 'charts' && (
              <>
                <SuspiciousTransactions edges={rows} risks={risks} selectedId={selected?.id} onView={view}
                  showAll={showAll} onShowAll={setShowAll} riskFiltered={riskFiltered} emptyText={emptyText} />
                <TransactionDetails ref={details} edge={selected} datasetId={datasetId} />
              </>
            )}
          </div>
          <footer className="dt-card dt-footer">
            <img src={logo} alt="" /><b>Digi<span>Trace</span></b><em>Uncover. Investigate. Prevent.</em><hr />
          </footer>
        </main>
      </div>
    </NotificationsProvider>
  );
}
