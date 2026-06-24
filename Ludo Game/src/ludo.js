//  52-cell clockwise main path (row, col), 0-indexed on 15×15 grid
//
//  Confirmed from board arrows:
//    ▼ [0,7]  = Green home-stretch entry (pieces come from right [0,8] → turn down)
//    → [7,0]  = Red   home-stretch entry (pieces come from below [8,0] → turn right)
//    ↑ [14,7] = Blue  home-stretch entry (pieces come from right [14,8] → turn up)
//    ← [7,14] = Yellow home-stretch entry (pieces come from above [6,14] → turn left)
//
//  Clockwise flow:
//   Red start [6,1] → right on row 6 (left arm top) →
//   up col 6 (top arm left) → right on row 0 to [0,7] green entry →
//   continue to [0,8] green spawn → down col 8 (top arm right) →
//   right on row 6 (right arm top) → [7,14] yellow entry → down col 14 →
//   left on row 8 (right arm bottom) → down col 8 (bottom arm right) →
//   [14,7] blue entry → left to [14,6] blue spawn → up col 6 (bottom arm) →
//   left on row 8 (left arm bottom) → [7,0] red entry → up col 0 → [6,0] → loop
// ═══════════════════════════════════════════════════════════════

const MAIN_PATH = [
  // RED START (left arm, moving right)
  [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],

  // ⬆ up (left side of top arm)
  [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],

  // ➡ top row (including FIXED corner)
  [0, 7], [0, 8],

  // ⬇ down (right side of top arm)
  [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],

  // ➡ right (top of right arm)
  [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],

  // ⬇ right column
  [7, 14], [8, 14],

  // ⬅ bottom of right arm
  [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],

  // ⬇ down (right side of bottom arm)
  [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],

  // ⬅ bottom row (including FIXED corner)
  [14, 7], [14, 6],

  // ⬆ up (left side of bottom arm)
  [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],

  // ⬅ left (bottom of left arm)
  [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],

  // ⬆ left column
  [7, 0],

  // 🔁 back to start
  [6, 0],
];

const PATH_LEN = MAIN_PATH.length; // 52

// Absolute main-path index of each color's spawn
const SPAWN = {
  red: 0,
  green: 13,
  yellow: 26,
  blue: 39
};


// Absolute main-path index of each color's home-entry cell
const HOME_ENTRY = {
  red: 50,
  green: 11,
  yellow: 24,
  blue: 37
};

// Steps from a color's spawn to their home-entry (going clockwise)
function homeEntrySteps(color) {
  return (HOME_ENTRY[color] - SPAWN[color] + PATH_LEN) % PATH_LEN;
}

// Home-stretch cells (6 cells each, leading toward center [7,7])
const HOME_STRETCH = {
  red: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6]],   // going right
  green: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7]],   // going down
  yellow: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9], [7, 8]],// going left
  blue: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7], [8, 7]],// going up
};
const HS_LEN = 6;

// Safe absolute path indices (can't be captured here)
// Safe absolute path indices (spawn cells + star cells)
const SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

const COLORS = ['red', 'green', 'yellow', 'blue'];
const FILL = { red: '#ef4444', green: '#22c55e', yellow: '#eab308', blue: '#3b82f6' };
const BORDER = { red: '#7f1d1d', green: '#14532d', yellow: '#713f12', blue: '#1e3a8a' };

// Yard positions (% of inner board width/height)
const YARD = {
  red: [{ x: 11, y: 9 }, { x: 28, y: 9 }, { x: 11, y: 26 }, { x: 28, y: 26 }],
  green: [{ x: 71, y: 9 }, { x: 88, y: 9 }, { x: 71, y: 26 }, { x: 88, y: 26 }],
  blue: [{ x: 11, y: 71 }, { x: 28, y: 71 }, { x: 11, y: 88 }, { x: 28, y: 88 }],
  yellow: [{ x: 71, y: 71 }, { x: 88, y: 71 }, { x: 71, y: 88 }, { x: 88, y: 88 }],
};

// ── State ────────────────────────────────────────────────────────
// piece.s: -1=yard, 0..50=main path steps from own spawn,
//          52..57=home stretch cells 1-6 (s-52 = index into HOME_STRETCH)
let G;
function newGame() {
  return {
    turn: 0, rolled: false, dice: 0, winner: null,
    pieces: Object.fromEntries(COLORS.map(c => [c, Array.from({ length: 4 }, () => ({ s: -1 }))]))
  };
}

// ── Coordinate helpers ───────────────────────────────────────────
function c2p(row, col) {
  const sz = 100 / 15;
  return { x: col * sz + sz / 2, y: row * sz + sz / 2 };
}

function pieceXY(color, i) {
  const { s } = G.pieces[color][i];
  if (s === -1) return YARD[color][i];
  if (s > 51) {
    const hi = s - 52;
    return hi >= HS_LEN ? c2p(7, 7) : c2p(...HOME_STRETCH[color][hi]);
  }
  return c2p(...MAIN_PATH[(SPAWN[color] + s) % PATH_LEN]);
}

// ── SVG overlay ──────────────────────────────────────────────────
let svg, pels = {};

function buildSVG() {
  const wrap = document.getElementById('board-wrap');
  svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  Object.assign(svg.style, {
    position: 'absolute', top: '16px', left: '16px',
    width: 'calc(100% - 32px)', height: 'calc(100% - 32px)',
    pointerEvents: 'none', zIndex: '20',
    borderRadius: '1rem', overflow: 'hidden'
  });
  wrap.appendChild(svg);

  for (const color of COLORS) {
    pels[color] = [];
    for (let i = 0; i < 4; i++) {
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      g.style.cssText = 'cursor:pointer;pointer-events:all;transition:transform .3s ease';

      const sh = document.createElementNS('http://www.w3.org/2000/svg', 'ellipse');
      sh.setAttribute('rx', '2.2'); sh.setAttribute('ry', '0.65'); sh.setAttribute('cy', '2.1');
      sh.setAttribute('fill', 'rgba(0,0,0,0.2)');

      const b = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      b.setAttribute('r', '2.6'); b.setAttribute('fill', FILL[color]);
      b.setAttribute('stroke', BORDER[color]); b.setAttribute('stroke-width', '0.45');

      const s2 = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      s2.setAttribute('r', '1'); s2.setAttribute('cx', '-0.85'); s2.setAttribute('cy', '-0.85');
      s2.setAttribute('fill', 'rgba(255,255,255,0.45)');

      g.appendChild(sh); g.appendChild(b); g.appendChild(s2);
      g.addEventListener('click', () => onPieceClick(color, i));
      svg.appendChild(g);
      pels[color].push(g);
    }
  }
}

function renderAll() {
  for (const color of COLORS)
    for (let i = 0; i < 4; i++) {
      const g = pels[color][i];
      const { x, y } = pieceXY(color, i);
      g.setAttribute('transform', `translate(${x},${y})`);
      const { s } = G.pieces[color][i];
      g.style.opacity = (s > 51 && s - 52 >= HS_LEN) ? '0' : '1';
    }
}

function setGlows(color, on) {
  for (const c of COLORS)
    for (let i = 0; i < 4; i++) {
      const g = pels[c][i];
      const b = g.children[1];
      const movable = on && c === color && G.rolled && canMove(c, i, G.dice);
      if (movable) {
        g.classList.add('piece-glow');
        b.setAttribute('stroke', 'white'); b.setAttribute('stroke-width', '1');
      } else {
        g.classList.remove('piece-glow');
        b.setAttribute('stroke', BORDER[c]); b.setAttribute('stroke-width', '0.45');
      }
    }
}

// ── Game logic ───────────────────────────────────────────────────
function canMove(color, i, dv) {
  const { s } = G.pieces[color][i];
  if (s > 51 && s - 52 >= HS_LEN) return false;   // finished
  if (s === -1) return dv === 6;             // yard: need 6
  if (s > 51) return s - 52 + dv <= HS_LEN - 1;   // home stretch
  // main path
  const maxS = homeEntrySteps(color);
  if (s + dv <= maxS) return true;             // stays on main path
  return dv - (maxS - s) <= HS_LEN;             // can reach home stretch
}

function doMove(color, i) {
  const p = G.pieces[color][i];
  const dv = G.dice;
  if (p.s === -1) { p.s = 0; checkCapture(color, i); return; }
  if (p.s > 51) { p.s = Math.min(p.s + dv, 52 + HS_LEN - 1); return; }
  const maxS = homeEntrySteps(color);
  const rem = maxS - p.s;
  if (dv <= rem) { p.s += dv; if (p.s < maxS) checkCapture(color, i); }
  else { p.s = Math.min(52 + dv - rem - 1, 52 + HS_LEN - 1); }
}

function checkCapture(color, i) {
  const { s } = G.pieces[color][i];
  if (s < 0 || s > 51) return;
  const abs = (SPAWN[color] + s) % PATH_LEN;
  if (SAFE.has(abs)) return;
  const [row, col] = MAIN_PATH[abs];
  for (const oc of COLORS) {
    if (oc === color) continue;
    for (let j = 0; j < 4; j++) {
      const op = G.pieces[oc][j];
      if (op.s < 0 || op.s > 51) continue;
      if ((SPAWN[oc] + op.s) % PATH_LEN === abs) {
        op.s = -1; fxCapture(row, col);
      }
    }
  }
}

function won(color) { return G.pieces[color].every(p => p.s > 51 && p.s - 52 >= HS_LEN); }
function anyMove(color, dv) { return G.pieces[color].some((_, i) => canMove(color, i, dv)); }

// ── Turn ─────────────────────────────────────────────────────────
function endTurn(bonus) {
  if (!bonus) G.turn = (G.turn + 1) % 4;
  G.rolled = false; G.dice = 0;
  setGlows(COLORS[G.turn], false);
  updateUI();
}

// ── Events ───────────────────────────────────────────────────────
function onRollClick(color) {
  if (G.winner) return;
  const cur = COLORS[G.turn];
  if (color !== cur) { toast(`It's ${cap(cur)}'s turn!`); return; }
  if (G.rolled) { toast('Already rolled — pick a piece!'); return; }

  animDice(color, () => {
    G.dice = Math.floor(Math.random() * 6) + 1;
    G.rolled = true;
    showDice(color, G.dice);
    updateUI();
    if (!anyMove(color, G.dice)) {
      toast(`${cap(color)} has no moves — skip!`);
      setTimeout(() => endTurn(false), 1300); return;
    }
    setGlows(color, true);
    const mv = [0, 1, 2, 3].filter(i => canMove(color, i, G.dice));
    if (mv.length === 1) setTimeout(() => onPieceClick(color, mv[0]), 450);
  });
}

function onPieceClick(color, i) {
  if (G.winner || color !== COLORS[G.turn]) return;
  if (!G.rolled) { toast('Roll first!'); return; }
  if (!canMove(color, i, G.dice)) { toast("Can't move that piece."); return; }
  doMove(color, i);
  renderAll();
  if (won(color)) { G.winner = color; updateUI(); showWinner(color); return; }
  setGlows(color, false);
  endTurn(G.dice === 6);
}

// ── Dice UI ──────────────────────────────────────────────────────
function diceCells(color) {
  return document.getElementById(`panel-${color}`)?.querySelectorAll('.grid.grid-cols-3>div');
}
function showDice(color, v) {
  diceCells(color)?.forEach((d, i) => {
    d.style.opacity = (i === v - 1) ? '1' : '0.12';
    d.style.transform = (i === v - 1) ? 'scale(1.1)' : 'scale(1)';
  });
}
function resetDice(color) {
  diceCells(color)?.forEach(d => { d.style.opacity = '0.3'; d.style.transform = 'scale(1)'; });
}
function animDice(color, cb) {
  const cells = diceCells(color); if (!cells) { cb(); return; }
  let n = 0;
  const iv = setInterval(() => {
    cells.forEach(d => d.style.opacity = '0.1');
    cells[Math.floor(Math.random() * 6)].style.opacity = '1';
    if (++n >= 10) { clearInterval(iv); cells.forEach(d => d.style.opacity = '0.12'); cb(); }
  }, 65);
}

// ── Panel highlight ───────────────────────────────────────────────
function updateUI() {
  const cur = COLORS[G.turn];
  COLORS.forEach(c => {
    const p = document.getElementById(`panel-${c}`);
    if (!p) return;
    const active = c === cur && !G.winner;
    p.style.boxShadow = active ? '0 0 8px 3px rgba(255,255,255,0.5)' : '';
    p.style.transform = active ? 'scale(1.04)' : '';
  });
  const el = document.getElementById('turn-display');
  if (G.winner) { el.textContent = `🏆 ${cap(G.winner)} Wins!`; el.style.color = FILL[G.winner]; }
  else if (G.rolled) { el.textContent = `${cap(cur)} rolled a ${G.dice} — pick a piece`; el.style.color = ''; }
  else { el.textContent = `It's ${cap(cur)}'s Turn — Roll the dice!`; el.style.color = ''; }
}

// ── Effects ──────────────────────────────────────────────────────
function fxCapture(row, col) {
  const { x, y } = c2p(row, col);
  const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  c.setAttribute('cx', x); c.setAttribute('cy', y); c.setAttribute('r', '3');
  c.setAttribute('fill', 'rgba(255,70,0,0.8)');
  svg.appendChild(c);
  let r = 3;
  const iv = setInterval(() => {
    r += 0.6; c.setAttribute('r', r);
    c.setAttribute('fill', `rgba(255,70,0,${Math.max(0, 0.8 - (r - 3) * 0.1)})`);
    if (r > 10) { clearInterval(iv); svg.removeChild(c); }
  }, 22);
}

function showWinner(color) {
  const m = document.createElement('div');
  Object.assign(m.style, {
    position: 'fixed', inset: '0', background: 'rgba(0,0,0,0.75)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    zIndex: '99999', backdropFilter: 'blur(6px)'
  });
  m.innerHTML = `<div style="background:#0f172a;border:3px solid ${FILL[color]};border-radius:1.5rem;
    padding:3rem 4rem;text-align:center;color:white;font-family:sans-serif;
    box-shadow:0 0 80px ${FILL[color]}44">
    <div style="font-size:4rem;margin-bottom:.6rem">🏆</div>
    <h2 style="font-size:2rem;font-weight:900;color:${FILL[color]};letter-spacing:.1em;
      text-transform:uppercase;margin-bottom:.3rem">${cap(color)} Wins!</h2>
    <p style="color:#94a3b8;margin-bottom:2rem">Congratulations!</p>
    <button id="play-again" style="background:${FILL[color]};color:white;border:none;
      padding:.75rem 2.5rem;border-radius:2rem;font-size:1rem;font-weight:700;cursor:pointer;
      letter-spacing:.05em;text-transform:uppercase">Play Again</button>
  </div>`;
  document.body.appendChild(m);
  document.getElementById('play-again').onclick = () => { m.remove(); resetGame(); };
}

function toast(msg) {
  document.getElementById('ludo-toast')?.remove();
  const t = document.createElement('div'); t.id = 'ludo-toast'; t.textContent = msg;
  Object.assign(t.style, {
    position: 'fixed', bottom: '2rem', left: '50%',
    transform: 'translateX(-50%)', background: 'rgba(15,23,42,0.95)', color: 'white',
    padding: '.65rem 1.4rem', borderRadius: '2rem', fontWeight: '600', fontSize: '.875rem',
    zIndex: '9999', border: '1px solid rgba(255,255,255,0.12)',
    animation: 'fadeUp .25s ease', letterSpacing: '.04em', whiteSpace: 'nowrap'
  });
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2100);
}

function resetGame() {
  G = newGame(); COLORS.forEach(resetDice);
  setGlows(COLORS[G.turn], false);
  renderAll(); updateUI();
}

function cap(s) { return s[0].toUpperCase() + s.slice(1); }

// ── Init ─────────────────────────────────────────────────────────
document.querySelectorAll('[data-spin]').forEach(btn => {
  btn.addEventListener('click', () => onRollClick(btn.dataset.spin));
});
G = newGame();
buildSVG();
renderAll();
updateUI();
COLORS.forEach(resetDice);


  