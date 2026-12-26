// Online storage: same functions as store-demo.js, backed by Firebase.
// These checks only give friendly messages. firestore.rules is what enforces the game.
var G = window.G || {};
(function () {
  const CACHE = 'rgs-revealed';
  const fail = msg => { throw new Error(msg); };
  const now = () => Date.now();
  const teams = Object.keys(G.TEAMS);
  const blank = () => ({ user: null, invited: false, admin: false, users: {}, results: {}, final: null, myPicks: {}, myBonus: null, picks: {}, bonuses: null });
  let A, F, auth, db, st = blank(), unsub = [], starting;

  const MESSAGES = {
    'auth/email-already-in-use': 'There is already an account with this email. Log in instead.',
    'auth/invalid-credential': 'Email or password not recognised.',
    'auth/invalid-email': "That email address doesn't look right.",
    'auth/weak-password': 'Choose a stronger password, with at least 8 characters.',
    'auth/password-does-not-meet-requirements': 'Choose a stronger password, with at least 8 characters.',
    'auth/too-many-requests': 'Too many tries. Wait a few minutes, then try again.',
    'auth/popup-closed-by-user': 'The Google window was closed before you finished.',
    'auth/cancelled-popup-request': 'The Google window was closed before you finished.',
    'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups for this site, or use your email.',
    'auth/unauthorized-domain': "Google login isn't enabled for this web address yet.",
    'auth/network-request-failed': 'No connection. Check your internet and try again.',
    'unavailable': 'No connection. Check your internet and try again.',
    'resource-exhausted': "The site has reached today's free limit. Try again tomorrow."
  };
  // Runs an online action and turns Firebase errors into plain words.
  async function run(fn, denied) {
    try { return await fn(); } catch (e) {
      if (!e.code) throw e;
      console.warn(e.code);
      fail(e.code === 'permission-denied' && denied ? denied : MESSAGES[e.code] || 'Something went wrong. Please try again.');
    }
  }
  const ref = (...path) => F.doc(db, ...path);
  const pair = d => [d.h, d.a];

  function readCache() {
    try { const c = JSON.parse(localStorage.getItem(CACHE)); if (c && c.uid === st.user.uid) { st.picks = c.picks; st.bonuses = c.bonuses; } } catch (e) { /* no cache */ }
  }
  function writeCache() {
    try { localStorage.setItem(CACHE, JSON.stringify({ uid: st.user.uid, picks: st.picks, bonuses: st.bonuses })); } catch (e) { /* private mode */ }
  }

  function start() {
    return starting = starting || (async () => {
      try {
        const [app, a, f] = await Promise.all(['app', 'auth', 'firestore'].map(n => import(G.SDK + 'firebase-' + n + '.js')));
        A = a; F = f;
        const fb = app.initializeApp(G.FIREBASE);
        auth = A.getAuth(fb); db = F.getFirestore(fb);
        await auth.authStateReady();
      } catch (e) { starting = null; fail("Couldn't connect. Check your internet, then refresh the page."); }
      if (auth.currentUser) await run(() => enter(auth.currentUser));
    })();
  }

  // Resolves on the first value, then keeps listening.
  const listen = (target, use) => new Promise((ok, no) => {
    let first = true;
    unsub.push(F.onSnapshot(target, snap => { use(snap); if (first) { first = false; ok(); } else G.refresh(); }, no));
  });
  function leave() { unsub.forEach(u => u()); unsub = []; st = blank(); }

  async function enter(user) {
    leave();
    st.user = { uid: user.uid };
    st.invited = (await F.getDoc(ref('members', user.uid))).exists();
    if (st.invited) await loadGame();
  }
  async function loadGame() {
    const uid = st.user.uid;
    readCache();
    await Promise.all([
      listen(F.collection(db, 'users'), snap => { st.users = {}; snap.forEach(d => { st.users[d.id] = d.data(); }); }),
      listen(ref('game', 'results'), snap => {
        const d = snap.exists() ? snap.data() : {};
        st.results = {}; st.final = d.final || null;
        for (const m of G.MATCHES) if (d[m.id]) st.results[m.id] = pair(d[m.id]);
      }),
      F.getDoc(ref('admins', uid)).then(d => { st.admin = d.exists(); }),
      F.getDoc(ref('bonus', uid)).then(d => { st.myBonus = d.exists() ? d.data() : null; }),
      ...G.MATCHES.map(m => F.getDoc(ref('matches', m.id, 'picks', uid)).then(d => { if (d.exists()) st.myPicks[m.id] = pair(d.data()); }))
    ]);
  }

  // Picks can't change after kick-off, so each match is fetched once and then remembered.
  async function loadRevealed() {
    const t = now(), jobs = [];
    const get = (col, use) => F.getDocs(col).then(snap => { const o = {}; snap.forEach(d => { o[d.id] = d.data(); }); use(o); }).catch(e => console.warn('Not revealed yet', e.code));
    for (const m of G.MATCHES) if (G.isRevealed(m, t) && !st.picks[m.id]) {
      jobs.push(get(F.collection(db, 'matches', m.id, 'picks'), o => { st.picks[m.id] = Object.fromEntries(Object.entries(o).map(([u, d]) => [u, pair(d)])); }));
    }
    if (G.isRevealed(G.MATCHES[0], t) && !st.bonuses) jobs.push(get(F.collection(db, 'bonus'), o => { st.bonuses = o; }));
    if (jobs.length) { await Promise.all(jobs); writeCache(); }
  }

  const BAD_CODE = "That invite code isn't right. Check the group chat.";
  const cleanCode = c => String(c || '').trim().toUpperCase() || fail('Enter your invite code first.');
  async function useCode(uid, code) {
    await run(() => F.setDoc(ref('members', uid), { code }), BAD_CODE);
    st.invited = true;
  }
  // A brand new account with a wrong code is removed again, so the person can simply retry.
  async function firstVisit(user, code) {
    try { await useCode(user.uid, code); } catch (e) {
      leave();
      await A.deleteUser(user).catch(() => A.signOut(auth));
      throw e;
    }
  }

  async function saveProfile(p) {
    const uid = st.user.uid, nickname = String(p.nickname || '').trim();
    if (nickname.length < 2 || nickname.length > 16) fail('Choose a nickname of 2 to 16 characters.');
    if (!teams.includes(p.team)) fail('Choose your favourite team.');
    if (!G.AVATARS.includes(p.avatar)) fail('Choose an avatar.');
    const key = 'n_' + [...nickname.normalize('NFC').toLowerCase()].map(c => /[a-z0-9]/.test(c) ? c : '_' + c.codePointAt(0).toString(16)).join(''), old = st.users[uid];
    const user = { nickname, avatar: p.avatar, team: p.team, key };
    await run(async () => {
      const batch = F.writeBatch(db);
      if (!old || old.key !== key) {
        const taken = await F.getDoc(ref('nicknames', key));
        if (taken.exists() && taken.data().uid !== uid) fail('That nickname is taken. Try another one.');
        if (!taken.exists()) batch.set(ref('nicknames', key), { uid });
        if (old) batch.delete(ref('nicknames', old.key));
      }
      batch.set(ref('users', uid), user);
      await batch.commit();
    }, "Your profile couldn't be saved. Try another nickname.");
    st.users[uid] = user;
  }

  G.store = {
    now,
    async load() {
      await start();
      if (st.invited) await loadRevealed();
      const uid = st.user && st.user.uid, me = uid && st.users[uid];
      return { user: st.user ? { uid, invited: st.invited } : null, me: me ? { uid, ...me } : null, admin: st.admin,
        players: Object.entries(st.users).map(([id, u]) => ({ uid: id, ...u })), picks: st.picks, bonuses: st.bonuses || {},
        results: st.results, final: st.final, myPicks: st.myPicks, myBonus: st.myBonus };
    },
    async signUp(email, password, code) {
      code = cleanCode(code);
      if (password.length < 8) fail('Use a password of at least 8 characters.');
      const { user } = await run(() => A.createUserWithEmailAndPassword(auth, email.trim(), password));
      await firstVisit(user, code);
      await run(() => enter(user));
    },
    async logIn(email, password) {
      const { user } = await run(() => A.signInWithEmailAndPassword(auth, email.trim(), password));
      await run(() => enter(user));
    },
    // code is only given when signing up. A new Google user who skipped it is asked on the next screen.
    async google(code) {
      if (code !== undefined) code = cleanCode(code);
      const res = await run(() => A.signInWithPopup(auth, new A.GoogleAuthProvider()));
      if (code !== undefined && A.getAdditionalUserInfo(res).isNewUser) await firstVisit(res.user, code);
      await run(() => enter(res.user));
    },
    async resetPassword(email) {
      if (!email.trim()) fail('Enter your email above first.');
      await run(() => A.sendPasswordResetEmail(auth, email.trim()));
      return 'If that email has an account, a reset link is on its way. Check your spam folder too.';
    },
    async logOut() {
      leave();
      try { localStorage.removeItem(CACHE); } catch (e) { /* private mode */ }
      await run(() => A.signOut(auth));
    },
    async join(profile, code) {
      if (!st.invited) { await useCode(st.user.uid, cleanCode(code)); await run(loadGame); }
      await saveProfile(profile);
    },
    updateProfile: saveProfile,
    async savePick(id, pick) {
      if (G.isLocked(G.match(id), now())) fail('Too late, predictions for this match are closed.');
      if (!pick.every(G.validScore)) fail("A rugby team can't finish on 1, 2 or 4. Check both scores.");
      await run(() => F.setDoc(ref('matches', id, 'picks', st.user.uid), { h: pick[0], a: pick[1] }), 'Not saved. Predictions for this match are closed.');
      st.myPicks[id] = pick;
    },
    async saveBonus(b) {
      if (G.isLocked(G.MATCHES[0], now())) fail('Too late, bonus picks are closed.');
      if (!teams.includes(b.winner) || !teams.includes(b.spoon)) fail('Answer all three questions.');
      if (b.winner === b.spoon) fail("The same team can't finish first and last.");
      await run(() => F.setDoc(ref('bonus', st.user.uid), b), 'Not saved. Bonus picks are closed.');
      st.myBonus = b;
    },
    async saveResult(id, r) {
      if (r && now() < G.match(id).kickoff) fail("This match hasn't started yet.");
      if (r && !r.every(G.validScore)) fail("A rugby team can't finish on 1, 2 or 4. Check both scores.");
      await run(() => F.setDoc(ref('game', 'results'), { [id]: r ? { h: r[0], a: r[1] } : F.deleteField() }, { merge: true }), 'Only the organiser can do this.');
      if (r) st.results[id] = r; else delete st.results[id];
    },
    async saveFinal(f) {
      if (f.winner === f.spoon) fail("The same team can't finish first and last.");
      await run(() => F.setDoc(ref('game', 'results'), { final: f }, { merge: true }), 'Only the organiser can do this.');
      st.final = f;
    }
  };
})();
