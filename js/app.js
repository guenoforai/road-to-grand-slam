// The pages. Talks only to G.store, so the storage can be swapped later.
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const T = c => G.TEAMS[c].name;
  const app = $('#app');
  let S, round = null, drafts = {}, authMode = 'signup', phase = '', toastTimer;

  const day = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  const hour = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' });
  const when = t => `${day.format(t)}, ${hour.format(t)}`;
  const nextMatch = () => G.MATCHES.find(m => !G.isLocked(m, G.store.now()));
  const phaseKey = () => G.MATCHES.map(m => +G.isLocked(m, G.store.now()) + +G.isRevealed(m, G.store.now())).join('');
  const pts = n => `${n} ${n === 1 ? 'point' : 'points'}`;
  function left(ms) {
    const s = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60;
    return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m ${String(s % 60).padStart(2, '0')}s`;
  }
  function toast(msg) { $('#toast').textContent = msg; clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('#toast').textContent = ''; }, 3500); }

  // ---------- pieces ----------
  const closes = m => `<strong data-close="${m.kickoff - G.LOCK_MS}">${left(m.kickoff - G.LOCK_MS - G.store.now())}</strong>`;
  function nextLine(br) {
    const m = nextMatch();
    return `<p class="next">${m ? `${br ? '' : 'Next: '}${T(m.home)} v ${T(m.away)}${br ? '<br>closes' : ', closes'} in ${closes(m)}` : 'All predictions are closed'}</p>`;
  }
  const team = (c, right) => `<div class="team">${G.shirt(c)}<span>${T(c)}</span>${right}</div>`;
  const stepper = (id, side, val, label) => `<div class="step"><button type="button" data-act="step" data-by="-1" aria-label="${label}: one less">−</button>
    <input id="${id}-${side}" name="${side}" inputmode="numeric" pattern="[0-9]*" maxlength="3" autocomplete="off" value="${esc(val ?? '')}" aria-label="${label} score"><button type="button" data-act="step" data-by="1" aria-label="${label}: one more">+</button></div>`;
  const teamPick = (name, val) => `<div class="pick six">${Object.keys(G.TEAMS).map(c => `<label><input type="radio" name="${name}" value="${c}" ${val === c ? 'checked' : ''} required>${G.shirt(c)}${T(c)}</label>`).join('')}</div>`;
  const profileFields = p => `<label class="f">Nickname<input id="nickname" name="nickname" minlength="2" maxlength="16" required autocomplete="nickname" value="${esc(p.nickname || '')}"></label>
    <fieldset><legend>Favourite team</legend>${teamPick('team', p.team)}</fieldset>
    <fieldset><legend>Avatar</legend><div class="pick">${G.AVATARS.map(a => `<label><input type="radio" name="avatar" value="${a}" ${(p.avatar || 'headband') === a ? 'checked' : ''}>${G.avatar(a, p.team)}${G.AVATAR_NAMES[a]}</label>`).join('')}</div></fieldset>`;
  const ptsTag = (s) => `<span class="tag ${s.exact ? 'exact' : s.points ? 'pts' : ''}">${s.exact ? 'Exact score! ' : ''}${s.points ? '+' : ''}${pts(s.points)}</span>`;

  // ---------- pages ----------
  function login() {
    const up = authMode === 'signup';
    return `<header class="home wrap">${G.mark}<h1>Road to Grand Slam</h1><p>Predict the Six Nations 2027 with friends.</p>${nextLine()}</header>
      <main class="wrap"><form class="card" data-form="auth"><h2>${up ? 'Join the game' : 'Log in'}</h2>
      ${up ? '<label class="f">Invite code<input id="code" name="code" required autocomplete="off" autocapitalize="characters"></label>' : ''}
      <button type="button" data-act="google">${up ? 'Sign up' : 'Log in'} with Google</button><p class="or">or use your email</p>
      <label class="f">Email<input id="email" name="email" type="email" required autocomplete="email"></label>
      <label class="f">Password<input id="password" name="password" type="password" required minlength="8" autocomplete="${up ? 'new-password' : 'current-password'}"></label>
      <p class="err" role="alert"></p><button class="main">${up ? 'Create account' : 'Log in'}</button>
      ${up ? '<p class="soft">Other players never see your email.</p>' : ''}
      <div class="row between"><button type="button" class="text" data-act="mode">${up ? 'I already have an account' : 'Create an account'}</button>
      ${up ? '' : '<button type="button" class="text" data-act="forgot">Forgot password?</button>'}</div></form></main>`;
  }
  function join() {
    return `<main class="wrap"><h2>Pick your colours</h2><form class="card" data-form="join">
      ${S.user.invited ? '' : '<label class="f">Invite code<input id="code" name="code" required autocomplete="off" autocapitalize="characters"></label>'}
      ${profileFields({})}<p class="err" role="alert"></p><button class="main">Join the game</button>
      <button type="button" class="text" data-act="logout">Log out</button></form></main>`;
  }
  function matchCard(m) {
    const now = G.store.now(), locked = G.isLocked(m, now), pick = S.myPicks[m.id], res = S.results[m.id], d = drafts[m.id];
    const v = d || pick || ['', ''];
    const right = (c, i) => locked ? (res ? `<span class="score">${res[i]}</span>` : '') : stepper(m.id, i ? 'a' : 'h', v[i], T(c));
    let foot;
    if (!locked) foot = `<p class="err" role="alert"></p><button class="main" ${d ? '' : 'hidden'}>${pick ? 'Save change' : 'Save prediction'}</button>`;
    else foot = `<div class="row between"><span>${pick ? `Your pick: <b>${pick[0]}–${pick[1]}</b>` : 'No prediction'}</span>${res ? ptsTag(G.scoreMatch(pick, res)) : `<span class="tag">${G.isRevealed(m, now) ? 'Waiting for the result' : 'Closed, kick-off soon'}</span>`}</div>
      ${G.isRevealed(m, now) ? `<a href="#match/${m.id}">See everyone's picks</a>` : "<p class=\"soft\">Everyone's picks appear at kick-off.</p>"}`;
    return `<form class="card match" data-form="pick" data-id="${m.id}"><div class="row between"><p class="when">${when(m.kickoff)}</p>${locked ? '' : `<span class="soft"><span class="saved" ${pick && !d ? '' : 'hidden'}><b>Saved</b>, </span>closes in ${closes(m)}</span>`}</div>
      <div class="teams">${team(m.home, right(m.home, 0))}${team(m.away, right(m.away, 1))}</div>${foot}</form>`;
  }
  const bonusText = b => `${T(b.winner)} to win, ${T(b.spoon)} last, ${b.slam ? 'a' : 'no'} Grand Slam`;
  function bonusCard() {
    const b = S.myBonus, locked = G.isLocked(G.MATCHES[0], G.store.now());
    if (locked) return `<div class="card"><h3>Your bonus picks</h3><p>${b ? bonusText(b) : 'You made no bonus picks.'}</p>${S.final ? `<div><span class="tag pts">${pts(G.scoreBonus(b, S.final))}</span></div>` : ''}</div>`;
    return `<details class="card" ${b ? '' : 'open'}><summary><b>Bonus picks: ${b ? 'saved' : 'up to 20 extra points'}</b></summary><form data-form="bonus" style="display:grid;gap:16px;margin-top:14px">
      ${bonusFields(b || {})}<p class="err" role="alert"></p><button class="main">Save bonus picks</button></form></details>`;
  }
  const bonusFields = b => `<fieldset><legend>Who wins the tournament?</legend>${teamPick('winner', b.winner)}</fieldset>
    <fieldset><legend>Who finishes last (wooden spoon)?</legend>${teamPick('spoon', b.spoon)}</fieldset>
    <fieldset><legend>Will any team win all five matches (Grand Slam)?</legend><div class="pick six">${[['yes', 'Yes', true], ['no', 'No', false]].map(o => `<label><input type="radio" name="slam" value="${o[0]}" ${b.slam === o[2] ? 'checked' : ''} required>${o[1]}</label>`).join('')}</div></fieldset>`;
  function predict() {
    if (!round) round = (nextMatch() || G.MATCHES[14]).round;
    return `<header class="top wrap"><p class="brand">${G.mark}Road to Grand Slam</p>${nextLine(true)}</header><main class="wrap">
      <div class="rounds" role="group" aria-label="Round">${[1, 2, 3, 4, 5].map(r => `<button data-act="round" data-r="${r}" aria-pressed="${r === round}" aria-label="Round ${r}">R${r}</button>`).join('')}</div>
      ${G.MATCHES.filter(m => m.round === round).map(matchCard).join('')}
      ${round === 1 || S.final ? bonusCard() : ''}<p class="lead">Times are shown in your own time zone.</p></main>`;
  }
  const board = () => G.leaderboard(S.players, S.picks, S.results, S.bonuses, S.final);
  function table() {
    const rows = board(), started = Object.keys(S.results).length > 0;
    const pod = started ? [rows[1], rows[0], rows[2]].map((r, i) => r ? `<div class="p${[2, 1, 3][i]}">${G.avatar(r.avatar, r.team)}${esc(r.nickname)}<span>${r.points}</span></div>` : '<div></div>').join('') : '';
    const list = rows.map(r => `<li class="${r.uid === S.me.uid ? 'me' : ''}"><span class="rank">${started ? r.rank : '–'}</span>${G.avatar(r.avatar, r.team)}<span class="who"><b>${esc(r.nickname)}</b><span class="soft">${started ? `${r.winners} right, ${r.exact} exact${S.final ? `, ${r.bonus} bonus` : ''}` : T(r.team)}</span></span><span class="num">${r.points}</span></li>`).join('');
    const rounds = G.roundWinners(rows, S.results).map(w => `<li><span class="who"><b>Round ${w.round}</b><span class="soft">${!w.started ? 'Not played yet' : !w.winners.length ? 'No points yet' : (w.complete ? '' : 'Leading so far: ') + w.winners.map(x => esc(x.nickname)).join(', ')}</span></span>${w.points ? `<span class="num">${w.points}</span>` : ''}</li>`).join('');
    return `<main class="wrap"><h2>Leaderboard</h2>${started ? `<div class="podium">${pod}</div>` : '<p class="lead">Points appear after the first match.</p>'}
      <div class="card"><ol class="list">${list}</ol></div><div class="card"><h3>Round winners</h3><ul class="list">${rounds}</ul></div></main>`;
  }
  function matchPage(id) {
    const m = G.match(id);
    if (!m) return predict();
    const res = S.results[id], open = G.isRevealed(m, G.store.now()) && !!S.picks[id], picks = S.picks[id] || {};
    const rows = S.players.map(p => ({ p, pick: picks[p.uid], s: G.scoreMatch(picks[p.uid], res) }))
      .sort((a, b) => b.s.points - a.s.points || !!b.pick - !!a.pick || a.p.nickname.localeCompare(b.p.nickname));
    return `<main class="wrap"><a href="#predict" style="color:#fff;font-weight:700">Back to matches</a><div class="card"><p class="when">${when(m.kickoff)}</p>
      <div class="teams">${[m.home, m.away].map((c, i) => team(c, res ? `<span class="score">${res[i]}</span>` : '')).join('')}</div></div>
      <div class="card"><h3>Everyone's picks</h3>${open ? `<ul class="list">${rows.map(r => `<li class="${r.p.uid === S.me.uid ? 'me' : ''}">${G.avatar(r.p.avatar, r.p.team)}<span class="who"><b>${esc(r.p.nickname)}</b>${res ? ptsTag(r.s) : ''}</span><span class="num">${r.pick ? `${r.pick[0]}–${r.pick[1]}` : 'No pick'}</span></li>`).join('')}</ul>` : `<p>${G.isRevealed(m, G.store.now()) ? "Picks aren't available yet. Refresh the page in a moment." : 'Hidden until kick-off.'}</p>`}</div></main>`;
  }
  function rules() {
    const P = G.POINTS;
    return `<main class="wrap"><h2>How points work</h2><div class="card"><h3>Each match</h3><table><tr><td>Right winner (or a draw you called)</td><td>${P.winner}</td></tr><tr><td>Winning margin within 5 points</td><td>+${P.margin}</td></tr><tr><td>Exact score</td><td>+${P.exact}</td></tr></table>
      <p>If Ireland win 24–20 and you said 24–20, you get 10. If you said 27–20, you get 5. If you said 40–10, you get 3. If you picked England, you get 0.</p></div>
      <div class="card"><h3>Bonus picks</h3><table><tr><td>Tournament winner</td><td>${P.champion}</td></tr><tr><td>Wooden spoon (last place)</td><td>${P.spoon}</td></tr><tr><td>Grand Slam, yes or no</td><td>${P.slam}</td></tr></table></div>
      <div class="card"><h3>Good to know</h3><p>Predictions close 10 minutes before each kick-off. Bonus picks close with the first match.</p><p>Everyone's picks appear at kick-off.</p><p>A missed match scores 0.</p><p>If points are level, most exact scores wins, then most right winners.</p></div></main>`;
  }
  function me() {
    return `<main class="wrap"><h2>Your profile</h2><form class="card" data-form="profile">${profileFields(S.me)}<p class="err" role="alert"></p><button class="main">Save profile</button><button type="button" class="text" data-act="logout">Log out</button></form></main>`;
  }
  function admin() {
    const now = G.store.now(), played = G.MATCHES.filter(m => now >= m.kickoff).reverse();
    return `<main class="wrap"><h2>Enter results</h2><p class="lead">Only you can see this page. Points update as soon as you save.</p>
      ${played.map(m => { const r = S.results[m.id] || ['', '']; return `<form class="card match" data-form="result" data-id="${m.id}"><p class="when">Round ${m.round}, ${when(m.kickoff)}</p><div class="teams">${[m.home, m.away].map((c, i) => team(c, stepper('res-' + m.id, i ? 'a' : 'h', r[i], T(c)))).join('')}</div>
        <p class="err" role="alert"></p><div class="row between"><button type="button" class="text" data-act="clear-result" data-id="${m.id}" ${S.results[m.id] ? '' : 'disabled'}>Remove result</button><button class="main">Save result</button></div></form>`; }).join('') || '<div class="card"><p>Matches appear here once they have kicked off.</p></div>'}
      ${G.MATCHES.every(m => S.results[m.id]) ? `<form class="card" data-form="final"><h3>Final standings, for bonus points</h3>${bonusFields(S.final || {})}<p class="err" role="alert"></p><button class="main">Save final standings</button></form>` : ''}</main>`;
  }

  // ---------- drawing the page ----------
  async function render() {
    S = await G.store.load();
    phase = phaseKey();
    demoBar();
    document.body.classList.toggle('home', !S.user);
    if (!S.user) { app.innerHTML = login(); return; }
    if (!S.me) { app.innerHTML = join(); return; }
    let [page, id] = location.hash.slice(1).split('/');
    const pages = { predict, table, rules, me, match: matchPage };
    if (S.admin) pages.admin = admin;
    if (!Object.hasOwn(pages, page)) page = 'predict';
    const tabs = [['predict', 'Predict'], ['table', 'Table'], ['rules', 'Rules'], ['me', 'Me']].concat(S.admin ? [['admin', 'Admin']] : []);
    app.innerHTML = pages[page](id) + `<nav class="tabs" aria-label="Pages"><div>${tabs.map(t => `<a href="#${t[0]}" ${t[0] === page || (page === 'match' && t[0] === 'predict') ? 'aria-current="page"' : ''}>${t[1]}</a>`).join('')}</div></nav>`;
  }
  function demoBar() {
    if (!G.demo) return;
    const st = G.demo.state, open = $('#demo details') ? $('#demo details').open : true;
    $('#demo').innerHTML = `<details ${open ? 'open' : ''}><summary>Test version: fake players, invented results</summary><div class="in">
      <label class="f">Pretend it is<select id="preset">${G.demo.presets.map((p, i) => `<option value="${i}" ${st.preset === String(i) ? 'selected' : ''}>${p[0]}</option>`).join('')}</select></label>
      <p>Invite code: <b>SCRUM27</b>. Any email and password work, and the password isn't saved.</p>
      ${S.me ? `<label class="ck"><input type="checkbox" id="is-admin" ${st.admin ? 'checked' : ''}>Show me the organiser's Admin page</label>` : ''}
      <div class="row">${S.me ? '<button data-act="demo-fill">Fill my empty picks</button>' : ''}<button data-act="demo-reset">Start over</button></div></div></details>`;
  }

  // ---------- actions ----------
  async function attempt(fn, form) {
    if (form) form.inert = true; // no double taps while saving
    try { const msg = await fn(); await render(); if (msg) toast(msg); }
    catch (e) { const p = form && $('.err', form); if (p) p.textContent = e.message; else toast(e.message); }
    finally { if (form) form.inert = false; }
  }
  // Live updates from other players. Never redraw over a form someone is filling in.
  G.refresh = () => { if (S && S.me && !$('form[data-form=bonus],form[data-form=profile],form[data-form=result],form[data-form=final]') && !document.activeElement.matches('input')) render(); };
  const num = v => /^\d{1,3}$/.test(v.trim()) ? Number(v) : NaN;
  const pair = f => [num(f.h.value), num(f.a.value)];
  const bonusOf = d => ({ winner: d.get('winner'), spoon: d.get('spoon'), slam: d.get('slam') === 'yes' });
  const profileOf = d => ({ nickname: d.get('nickname'), avatar: d.get('avatar'), team: d.get('team') });
  function touched(form) {
    if (form.dataset.form !== 'pick') return;
    const id = form.dataset.id, old = S.myPicks[id], v = [form.h.value, form.a.value], b = $('button.main', form);
    const same = old && String(old[0]) === v[0] && String(old[1]) === v[1];
    if (same) delete drafts[id]; else drafts[id] = v;
    b.hidden = !drafts[id] || (!old && !v[0] && !v[1]);
    $('.saved', form).hidden = !same;
    $('.err', form).textContent = '';
  }
  document.addEventListener('submit', e => {
    e.preventDefault();
    const f = e.target, d = new FormData(f), id = f.dataset.id;
    attempt({
      auth: async () => { await (authMode === 'signup' ? G.store.signUp(d.get('email'), d.get('password'), d.get('code')) : G.store.logIn(d.get('email'), d.get('password'))); },
      join: async () => { await G.store.join(profileOf(d), d.get('code')); location.hash = 'predict'; scrollTo(0, 0); return "You're in!"; },
      profile: async () => { await G.store.updateProfile(profileOf(d)); return 'Profile saved'; },
      pick: async () => { await G.store.savePick(id, pair(f)); delete drafts[id]; return 'Prediction saved'; },
      bonus: async () => { await G.store.saveBonus(bonusOf(d)); return 'Bonus picks saved'; },
      result: async () => { await G.store.saveResult(id, pair(f)); return 'Result saved, points updated'; },
      final: async () => { await G.store.saveFinal(bonusOf(d)); return 'Final standings saved'; }
    }[f.dataset.form], f);
  });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const form = b.closest('form');
    const acts = {
      step() {
        const i = $('input', b.parentElement), by = Number(b.dataset.by);
        let n = i.value === '' || isNaN(num(i.value)) ? (by > 0 ? 0 : -1) : num(i.value) + by;
        while (n > 0 && !G.validScore(n) && n < 150) n += by;
        i.value = Math.min(150, Math.max(0, n)); touched(form);
      },
      round() { round = Number(b.dataset.r); render(); },
      mode() { authMode = authMode === 'signup' ? 'login' : 'signup'; render(); },
      google() { attempt(async () => { await G.store.google(form.code ? form.code.value : undefined); }, form); },
      forgot() { attempt(() => G.store.resetPassword(form.email.value), form); },
      logout() { drafts = {}; authMode = 'login'; attempt(() => G.store.logOut()); },
      'clear-result'() { if (confirm('Remove this result? Points for this match will go back to zero.')) attempt(async () => { await G.store.saveResult(b.dataset.id, null); return 'Result removed'; }, form); },
      'demo-fill'() { G.demo.fill(); drafts = {}; attempt(async () => 'Empty picks filled with random scores'); },
      'demo-reset'() { if (confirm('Erase your test profile and picks?')) { G.demo.reset(); drafts = {}; round = null; authMode = 'signup'; location.hash = ''; render(); } }
    };
    acts[b.dataset.act]();
  });
  document.addEventListener('input', e => { const f = e.target.closest('form[data-form=pick]'); if (f) touched(f); });
  document.addEventListener('change', e => {
    if (e.target.id === 'preset') { G.demo.setPreset(Number(e.target.value)); round = null; drafts = {}; render(); }
    if (e.target.id === 'is-admin') { G.demo.setAdmin(e.target.checked); render(); }
    if (e.target.name === 'team') document.querySelectorAll('input[name=avatar]').forEach(i => { i.nextElementSibling.outerHTML = G.avatar(i.value, e.target.value); });
  });
  window.addEventListener('hashchange', () => { render(); scrollTo(0, 0); });
  $('#pitch').innerHTML = G.pitch(true) + G.pitch(false);
  setInterval(() => {
    if (!S) return;
    if (phaseKey() !== phase) { render(); return; }
    document.querySelectorAll('[data-close]').forEach(el => { el.textContent = left(Number(el.dataset.close) - G.store.now()); });
  }, 1000);
  render().catch(e => { app.innerHTML = '<p class="boot"></p>'; $('.boot').textContent = e.message; });
})();
