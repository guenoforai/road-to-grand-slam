// The game rules. Pure functions: no page, no storage.
var G = window.G || {};
G.LOCK_MS = 10 * 60 * 1000;
G.POINTS = { winner: 3, margin: 2, exact: 5, champion: 10, spoon: 5, slam: 5 };

G.isLocked = (match, now) => now >= match.kickoff - G.LOCK_MS;
G.isRevealed = (match, now) => now >= match.kickoff;
G.match = id => G.MATCHES.find(m => m.id === id);

// 1, 2 and 4 are the only totals a rugby team can't finish on.
G.validScore = n => Number.isInteger(n) && n >= 0 && n <= 150 && ![1, 2, 4].includes(n);

// pick and result are [home, away]
G.scoreMatch = function (pick, result) {
  const out = { points: 0, winner: false, margin: false, exact: false };
  if (!pick || !result) return out;
  const p = pick[0] - pick[1], r = result[0] - result[1];
  if (Math.sign(p) !== Math.sign(r)) return out;
  out.winner = true;
  out.margin = Math.abs(p - r) <= 5;
  out.exact = pick[0] === result[0] && pick[1] === result[1];
  out.points = G.POINTS.winner + (out.margin ? G.POINTS.margin : 0) + (out.exact ? G.POINTS.exact : 0);
  return out;
};

G.scoreBonus = function (bonus, final) {
  if (!bonus || !final) return 0;
  return (bonus.winner === final.winner ? G.POINTS.champion : 0)
    + (bonus.spoon === final.spoon ? G.POINTS.spoon : 0)
    + (bonus.slam === final.slam ? G.POINTS.slam : 0);
};

// picks: { matchId: { uid: [h,a] } }, bonuses: { uid: {...} }
G.leaderboard = function (players, picks, results, bonuses, final) {
  const rows = players.map(p => {
    const row = { ...p, points: 0, exact: 0, winners: 0, bonus: G.scoreBonus(bonuses[p.uid], final), rounds: {} };
    for (const m of G.MATCHES) {
      const s = G.scoreMatch((picks[m.id] || {})[p.uid], results[m.id]);
      row.points += s.points;
      row.exact += s.exact ? 1 : 0;
      row.winners += s.winner ? 1 : 0;
      row.rounds[m.round] = (row.rounds[m.round] || 0) + s.points;
    }
    row.points += row.bonus;
    return row;
  });
  const cmp = (a, b) => b.points - a.points || b.exact - a.exact || b.winners - a.winners;
  rows.sort((a, b) => cmp(a, b) || a.nickname.localeCompare(b.nickname));
  rows.forEach((r, i) => { r.rank = i && cmp(rows[i - 1], r) === 0 ? rows[i - 1].rank : i + 1; });
  return rows;
};

// A round has a winner once its three results are in. Ties share it.
G.roundWinners = function (rows, results) {
  return [1, 2, 3, 4, 5].map(round => {
    const ms = G.MATCHES.filter(m => m.round === round);
    const done = ms.filter(m => results[m.id]).length;
    const best = Math.max(0, ...rows.map(r => r.rounds[round]));
    return { round, started: done > 0, complete: done === ms.length, points: best,
      winners: best ? rows.filter(r => r.rounds[round] === best) : [] };
  });
};
