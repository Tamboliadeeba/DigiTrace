// One place for what each colour means. Values are the backend's own status and level names.
const GROUPS = {
  darkred: ['CRITICAL'],
  red: ['HIGH', 'FAILED', 'REJECTED', 'DISABLED'],
  orange: ['MEDIUM'],
  yellow: ['SUBMITTED', 'NEW'],
  green: ['LOW', 'RESOLVED', 'CLOSED', 'COMPLETED', 'IN_PROGRESS', 'ACTIVE', 'Read', 'Uploaded'],
  blue: ['UNDER_REVIEW', 'UNDER_INVESTIGATION', 'PROCESSING'],
  cyan: ['OPEN', 'INFO', 'ACKNOWLEDGED', 'UPLOADED'],
  muted: ['NOT_SCORED', 'DISMISSED'],
};
export const TONE = Object.fromEntries(Object.entries(GROUPS).flatMap(([tone, values]) => values.map((v) => [v, tone])));

// Cards are coloured by purpose, read from the title. The first match wins.
// "risk" and "state" cards then follow the badge they contain (see colors.css).
const CARDS = [
  [/risk score|flagged|suspect account|account investigation|selected account/i, 'risk'],
  [/analysis status|investigation status/i, 'state'],
  [/ai-|model|detection|scoring|risk distribution|analysis|analytics/i, 'purple'],
  [/suspicious|mule|fraud|reason for/i, 'red'],
  [/summary|findings/i, 'green'],
  [/risk|alert/i, 'orange'],
  [/select/i, 'cyan'],
  [/evidence|complaint|transaction|money trail|transfers/i, 'blue'],
];
export const cardTone = (title) => (typeof title === 'string' && CARDS.find(([re]) => re.test(title))?.[1]) || 'cyan';

const STATS = [
  [/critical|high|failed|suspicious|mule/i, 'red'], [/resolved|closed|completed|verified|^read/i, 'green'],
  [/pending|unread|new/i, 'yellow'], [/under|progress|active|open/i, 'blue'], [/risk|medium/i, 'orange'],
];
export const statTone = (text) => STATS.find(([re]) => re.test(text))?.[1] || 'cyan';
