// Tabs that group several existing pages. The chosen view is kept in the address.
import { Link, useSearchParams } from 'react-router-dom';
import { Cases } from './Cases.jsx';
import { Mules, Network, Risk, Transactions } from './Analysis.jsx';
import { UploadScore } from './UploadScore.jsx';

function Section({ views }) {
  const [params] = useSearchParams();
  const current = views.find(([key]) => key === params.get('view')) || views[0];
  const dataset = params.get('dataset');
  const Page = current[2];
  return (
    <>
      <nav className="filters" aria-label="Views">
        {views.map(([key, text]) => (
          <Link key={key} className={`btn small ${current[0] === key ? 'primary' : ''}`} to={`?${new URLSearchParams({ view: key, ...(dataset && { dataset }) })}`}>{text}</Link>
        ))}
      </nav>
      <Page key={current[0]} />
    </>
  );
}

const UPLOAD = [['score', 'Upload & Score', UploadScore], ['transactions', 'Transaction Analysis', Transactions], ['mules', 'Mule Accounts', Mules], ['risk', 'Risk Assessment', Risk]];
const CASES = [['list', 'Cases', Cases], ['network', 'Network Visualization', Network]];
export const UploadSection = () => <Section views={UPLOAD} />;
export const CasesSection = () => <Section views={CASES} />;
