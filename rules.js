// ---------- Rules (pure, no drawing) ----------
const CAP = 4;                                                         // modes: 6 or 9 bottles, read from s.jars.length
const big = s => s.jars.length > 6;
const run = j => { let n = 0; while (n < j.length && j[j.length - 1 - n] === j[j.length - 1]) n++; return n; };
const canPour = (a, b) => a !== b && a.length && b.length < CAP && (!b.length || b[b.length - 1] === a[a.length - 1]);
const pointless = (a, b) => !b.length && run(a) === a.length;           // moving a one-colour jar to an empty one
const sealed = j => j.length === CAP && run(j) === CAP;
const level = s => 1 + Math.floor(s.done / 5);
const colours = s => big(s) ? Math.min(8, 5 + Math.ceil(level(s) / 3)) : Math.min(7, 3 + Math.ceil(level(s) / 2));
const perWave = s => (level(s) < 6 ? 2 : level(s) < 14 ? 3 : 4) + (big(s) ? 1 : 0);          // drops in each fall
const gap = s => level(s) < 3 ? 4 : 3;                                   // pours between falls
const moves = s => { const m = []; s.jars.forEach((a, i) => s.jars.forEach((b, k) => { if (canPour(a, b) && !pointless(a, b)) m.push([i, k]); })); return m; };
const room = s => s.jars.reduce((n, j) => n + CAP - j.length, 0);
function draw(s) {
  if (!s.bag.length) { for (let c = 0; c < colours(s); c++) s.bag.push(c, c); for (let i = s.bag.length; i-- > 1;) { const k = Math.random() * (i + 1) | 0; [s.bag[i], s.bag[k]] = [s.bag[k], s.bag[i]]; } }
  return s.bag.pop();
}
function planWave(s) {                                                   // choose colours and landing jars ahead of time
  s.next = []; s.wait = gap(s);
  const free = s.jars.map(j => CAP - j.length);
  for (let i = 0; i < perWave(s); i++) {
    let open = free.map((f, k) => f > 0 ? k : -1).filter(k => k >= 0 && !s.next.some(n => n.j === k));
    if (!open.length) open = free.map((f, k) => f > 0 ? k : -1).filter(k => k >= 0);
    const j = open.length ? open[Math.random() * open.length | 0] : Math.random() * s.jars.length | 0;
    free[j]--; s.next.push({ c: draw(s), j });
  }
}
function landing(s, n) {                                                 // planned jar, else any with room, else -1
  if (s.jars[n.j].length < CAP) return n.j;
  const open = s.jars.map((j, k) => j.length < CAP ? k : -1).filter(k => k >= 0);
  return open.length ? open[Math.random() * open.length | 0] : -1;
}
function fresh(n) {
  const s = { jars: Array(n).fill(0), score: 0, done: 0, chain: 0, nova: 0, bag: [], next: [], wait: 0, over: false };
  do { s.bag = []; s.jars = s.jars.map((_, i) => i < n - (n > 6 ? 3 : 2) ? [draw(s), draw(s), draw(s)] : []); } while (s.jars.some(j => j.length && run(j) > 2));
  planWave(s); return s;
}
