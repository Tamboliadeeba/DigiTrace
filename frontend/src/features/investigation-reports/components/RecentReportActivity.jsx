import React from 'react';
import Icon from '../../mule-detection/components/Icon';
import { formatTime } from '../../mule-detection/services/muleDetectionService';

export default function RecentReportActivity({ activity }) {
  return (
    <section className="mdd-card rpt-activity">
      <div className="mdd-title rpt-head"><Icon name="bolt" size={28} className="gold" /><h3>Recent Report Activity</h3></div>
      {!activity.length ? <p className="mdd-empty">No recent report activity available.</p> : (
        <ol>{activity.slice(0, 4).map((a) => <li key={a.at + a.text}>{a.text}<time>{formatTime(a.at)}</time></li>)}</ol>
      )}
      {activity.length > 0 && <p className="mdd-hint">Activity in this browser only.</p>}
    </section>
  );
}
