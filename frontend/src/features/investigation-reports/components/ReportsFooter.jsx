import React from 'react';
import mark from '../../mule-detection/assets/digitrace-mark.png';

export default function ReportsFooter() {
  return (
    <footer className="rpt-footer">
      <img src={mark} alt="" /><strong>Digi<em>Trace</em></strong><span>Uncover. Investigate. Prevent.</span><i />
    </footer>
  );
}
