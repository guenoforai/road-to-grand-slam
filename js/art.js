// Drawings: pitch, jerseys, ball avatars. No official logos.
var G = window.G || {};
G.AVATARS = ['headband', 'cap', 'grin', 'shades', 'tache', 'mud', 'eye', 'beret'];
G.AVATAR_NAMES = { headband: 'Taped', cap: 'Scrum cap', grin: 'Grin', shades: 'Shades', tache: 'Tache', mud: 'Muddy', eye: 'Black eye', beret: 'Beret' };

G.shirt = function (code) {
  const t = G.TEAMS[code];
  return `<svg class="shirt" viewBox="0 0 80 76" aria-hidden="true">
    <path d="M28 5 11 12 2 34l14 6 4-9v41h40V31l4 9 14-6-9-22L52 5c-5 6-19 6-24 0Z" fill="${t.color}"/>
    ${code === 'ENG' || code === 'WAL' ? '' : `<path d="M20 38h40v5H20z" fill="${t.trim}" opacity=".9"/>`}
    <path d="m4.3 28.5-2.3 5.5 14 6 2.5-5.6ZM75.7 28.5l2.3 5.5-14 6-2.5-5.6Z" fill="${t.cuff}"/>
    <path d="M28 5c5 6 19 6 24 0l4 1.7C50 17 30 17 24 6.7Z" fill="${t.trim}"/>
    <path d="M28 5 11 12 2 34l14 6 4-9v41h40V31l4 9 14-6-9-22L52 5c-5 6-19 6-24 0Z" fill="none" stroke="#14284b" stroke-opacity=".45" stroke-width="1.5" stroke-linejoin="round"/></svg>`;
};

G.avatar = function (kind, team) {
  const bg = (G.TEAMS[team] || { color: '#dfe5ee' }).color;
  const eyes = '<circle cx="25" cy="31" r="2.2"/><circle cx="39" cy="31" r="2.2"/>';
  const smile = '<path d="M27 41q5 4 10 0" fill="none" stroke="#33200f" stroke-width="1.8" stroke-linecap="round"/>';
  const extra = {
    headband: eyes + smile + '<path d="M14.5 22q17.5-6 35 0l1 4.5q-18.5-6-37 0Z" fill="#fff"/>',
    cap: eyes + smile + '<path d="M13.5 26Q17 6 32 6t18.5 20q-18.5-7-37 0Z" fill="#14284b"/><path d="M32 6v16M23 10l2 13M41 10l-2 13" stroke="#8fa0bd" stroke-width="1.2"/>',
    grin: eyes + '<path d="M24 39h16q-1 8-8 8t-8-8Z"/><path d="M25.5 40h13v3h-13Z" fill="#fff"/>',
    shades: smile + '<path d="M17 28h30v2q-1 6-6.5 6T34 31h-4q-1 5-6.5 5T17 30Z" fill="#14202e"/>',
    tache: eyes + '<path d="M32 38.5q-5-3-10 2.5 6 3.5 10 .5 4 3 10-.5-5-5.5-10-2.5Z"/>',
    mud: eyes + smile + '<g fill="#5d4023"><path d="M16 23q5-5 9-1 1 4-4 3-4 3-5-2Z"/><circle cx="45" cy="41" r="3"/><circle cx="41" cy="46" r="1.5"/><circle cx="37" cy="17" r="2.3"/></g>',
    eye: '<circle cx="39" cy="31" r="6.5" fill="#74508c"/>' + eyes + smile,
    beret: eyes + smile + '<path d="M12.5 20Q15 7 33 8t18.5 9.5q-3 4.5-19.5 3.5-13 0-19.5-1Z" fill="#14284b"/><path d="m33 9 1.5-4" stroke="#14284b" stroke-width="2"/>'
  }[kind] || eyes + smile;
  return `<svg class="avatar" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="31" fill="${bg}" stroke="#14284b" stroke-opacity=".3"/>
    <ellipse cx="32" cy="32" rx="19.5" ry="25" fill="#d99a5e"/><path d="M42 11q16 21 0 42 6-21 0-42Z" fill="#b97a40" opacity=".55"/><g fill="#33200f">${extra}</g></svg>`;
};

G.mark = `<svg class="mark" viewBox="0 0 48 48" aria-hidden="true"><path d="M10 45V4M38 45V4M10 29h28" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
  <ellipse cx="24" cy="15" rx="5" ry="8" transform="rotate(35 24 15)" fill="currentColor"/></svg>`;

// A pitch from above, to real proportions: 100m between goal lines, 10m in-goals, 70m wide.
// It stretches to fit the screen, upright on phones and sideways on computers.
G.pitch = function (upright) {
  const L = [], W = 70, H = 120;
  const line = (x1, y1, x2, y2, c = '') => L.push(upright ? `<path class="${c}" d="M${x1} ${y1}L${x2} ${y2}"/>` : `<path class="${c}" d="M${y1} ${x1}L${y2} ${x2}"/>`);
  line(0, 0, 0, H); line(W, 0, W, H);                                  // touchlines
  [0, 10, 32, 60, 88, 110, H].forEach(y => line(0, y, W, y));          // dead-ball, goal, 22m, halfway
  [50, 70].forEach(y => line(0, y, W, y, 'ten'));                      // 10m lines
  [5, 15, W - 15, W - 5].forEach(x => line(x, 15, x, 105, 'lineout')); // 5m and 15m lineout lines
  [15, 105].forEach(y => line(5, y, W - 5, y, 'lineout'));             // 5m from the goal line
  [10, 110].forEach(y => [32.2, 37.8].forEach(x => line(x, y - 1, x, y + 1, 'post')));
  return `<svg class="${upright ? 'up' : 'flat'}" viewBox="0 0 ${upright ? `${W} ${H}` : `${H} ${W}`}" preserveAspectRatio="none">${L.join('')}</svg>`;
};
