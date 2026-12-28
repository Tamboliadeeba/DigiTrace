import React from 'react';
import Icon from './Icons';

function Art() {
  const dots = [];
  for (let x = 0; x < 60; x += 1) {
    for (let y = 0; y < 9; y += 1) {
      if ((x * 7 + y * 13) % 5 < 2) dots.push(<circle key={`${x}-${y}`} cx={x * 10} cy={y * 12 + 4} r="1.4" />);
    }
  }
  return (
    <svg className="ic-banner-art" viewBox="0 0 600 110" preserveAspectRatio="xMaxYMid meet" aria-hidden="true">
      <g fill="#008dff" opacity=".35">{dots}</g>
      <g fill="none" stroke="#00cfff" strokeWidth="1.5">
        <ellipse cx="440" cy="55" rx="100" ry="24" opacity=".6" />
        <ellipse cx="440" cy="55" rx="75" ry="15" opacity=".35" />
        <path fill="#062849" strokeWidth="4" d="M440 5 394 19v32c0 28 22 45 46 54 24-9 46-26 46-54V19z" />
        <g strokeWidth="3" strokeLinecap="round">
          <path d="M420 68c-8-19 0-38 20-38s27 17 21 33" />
          <path d="M427 76c-3-12-6-33 13-35 17 0 17 20 10 37" />
          <path d="M438 82c5-12 1-20 2-30" />
        </g>
      </g>
    </svg>
  );
}

export default function Banner({ onCreate }) {
  return (
    <section className="ic-banner">
      <Art />
      <span className="ic-banner-icon">
        <Icon name="folder" size={64} />
        <span className="ic-banner-lens"><Icon name="search" size={30} /></span>
      </span>
      <div className="ic-banner-text">
        <h1>Investigation <em>Cases</em></h1>
        <p>Manage, monitor and investigate suspicious financial activities.</p>
      </div>
      <button type="button" className="ic-btn ic-create" onClick={onCreate}>
        <Icon name="plus" /> Create New Case
      </button>
    </section>
  );
}
