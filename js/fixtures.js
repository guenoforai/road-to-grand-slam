// Teams and the 15 fixtures. Kick-off times are UTC (= GMT in Feb/March).
// Source: irishrugby.ie, "Guinness Men's Six Nations fixtures confirmed for 2027".
var G = window.G || {};
G.TEAMS = {
  ENG: { name: 'England',  color: '#ffffff', trim: '#d5202f', cuff: '#d5202f' },
  FRA: { name: 'France',   color: '#1f3fa8', trim: '#ffffff', cuff: '#d5202f' },
  IRE: { name: 'Ireland',  color: '#12804a', trim: '#ffffff', cuff: '#14284b' },
  ITA: { name: 'Italy',    color: '#2f9be6', trim: '#ffffff', cuff: '#ffffff' },
  SCO: { name: 'Scotland', color: '#14234d', trim: '#ffffff', cuff: '#8a78c9' },
  WAL: { name: 'Wales',    color: '#cf1f2e', trim: '#ffffff', cuff: '#12804a' }
};
G.MATCHES = [
  ['r1m1', 1, '2027-02-05T20:10Z', 'IRE', 'ENG'],
  ['r1m2', 1, '2027-02-06T14:10Z', 'SCO', 'ITA'],
  ['r1m3', 1, '2027-02-06T16:40Z', 'FRA', 'WAL'],
  ['r2m1', 2, '2027-02-13T14:10Z', 'ITA', 'IRE'],
  ['r2m2', 2, '2027-02-13T16:40Z', 'SCO', 'WAL'],
  ['r2m3', 2, '2027-02-14T15:10Z', 'ENG', 'FRA'],
  ['r3m1', 3, '2027-02-20T14:10Z', 'WAL', 'IRE'],
  ['r3m2', 3, '2027-02-20T16:40Z', 'ENG', 'ITA'],
  ['r3m3', 3, '2027-02-21T15:10Z', 'FRA', 'SCO'],
  ['r4m1', 4, '2027-03-05T20:10Z', 'SCO', 'IRE'],
  ['r4m2', 4, '2027-03-06T14:10Z', 'ITA', 'FRA'],
  ['r4m3', 4, '2027-03-06T16:40Z', 'WAL', 'ENG'],
  ['r5m1', 5, '2027-03-13T14:10Z', 'ITA', 'WAL'],
  ['r5m2', 5, '2027-03-13T16:40Z', 'ENG', 'SCO'],
  ['r5m3', 5, '2027-03-13T20:10Z', 'IRE', 'FRA']
].map(function (m) {
  return { id: m[0], round: m[1], kickoff: Date.parse(m[2]), home: m[3], away: m[4] };
});
