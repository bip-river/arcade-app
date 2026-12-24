
export const GUIDES = {
  klondike: { load: () => import('./klondike.js'), lessons: 0 },
  freecell: { load: () => import('./freecell.js'), lessons: 3 },
  pyramid: { load: () => import('./pyramid.js'), lessons: 3 },
  golf: { load: () => import('./golf.js'), lessons: 3 },
  spider: { load: () => import('./spider.js'), lessons: 0 },
  mines: { load: () => import('./mines.js'), lessons: 3 },
  2048: { load: () => import('./g2048.js'), lessons: 0 },
  mahjong: { load: () => import('./mahjong.js'), lessons: 0 },
  pipes: { load: () => import('./pipes.js'), lessons: 0 },
  blocks: { load: () => import('./blocks.js'), lessons: 0 },
  labyrinth: { load: () => import('./labyrinth.js'), lessons: 0 },
  tictactoe: { load: () => import('./tictactoe.js'), lessons: 0, puzzles: 2 },
  catmouse: { load: () => import('./catmouse.js'), lessons: 0 },
  slide: { load: () => import('./slide.js'), lessons: 0 },
  sudoku: { load: () => import('./sudoku.js'), lessons: 0 },
  nonogram: { load: () => import('./nonogram.js'), lessons: 0 },
  bubbles: { load: () => import('./bubbles.js'), lessons: 0 },
  chimes: { load: () => import('./chimes.js'), lessons: 0 },
  walls: { load: () => import('./walls.js'), lessons: 0 },
  powder: { load: () => import('./powder.js'), lessons: 0 },
  marblerun: { load: () => import('./marblerun.js'), lessons: 0 },
  escape: { load: () => import('./escape.js'), lessons: 0 },
  dominoes: { load: () => import('./dominoes.js'), lessons: 0 },
  checkers: { load: () => import('./checkers.js'), lessons: 0, puzzles: 5 },
  reversi: { load: () => import('./reversi.js'), lessons: 0 },
  liarsdice: { load: () => import('./liarsdice.js'), lessons: 0 },
  hearts: { load: () => import('./hearts.js'), lessons: 0 },
  blueribbon: { load: () => import('./blueribbon.js'), lessons: 0 },
  chess: { load: () => import('./chess.js'), lessons: 0, puzzles: 5 },
  go: { load: () => import('./go.js'), lessons: 0 },
  backgammon: { load: () => import('./backgammon.js'), lessons: 0 },
  pinball: { load: () => import('./pinball.js'), lessons: 0 },
  belldrops: { load: () => import('./belldrops.js'), lessons: 0 },
};

export const hasGuide = id => id in GUIDES;
export const lessonCount = id => (GUIDES[id] ? GUIDES[id].lessons : 0);
export const guideHint = id => (lessonCount(id) ? 'Guide and lessons' : GUIDES[id] && GUIDES[id].puzzles ? 'Guide and puzzles' : 'Guide');

export const LOCKED = new Set();
export const isLocked = (id, level) => LOCKED.has(`${id}:${level}`);

export async function loadGuide(id) {
  const g = GUIDES[id];
  return g ? (await g.load()).guide : null;
}

export async function loadHowto(id, opts = {}) {
  const g = GUIDES[id];
  const h = g ? (await g.load()).howto : null;
  return typeof h === 'function' ? h(opts) : h || null;
}

const RANKS = 'A23456789TJQK', SUITS = 'cdhs';
export function cardId(code) {
  const r = RANKS.indexOf(code[0]), s = SUITS.indexOf(code[1]);
  if (code.length !== 2 || r < 0 || s < 0) throw new Error('Not a card: ' + code);
  return r * 4 + s;
}
export const cardIds = text => text.trim().split(/\s+/).map(cardId);

export const cardCode = v => RANKS[v >> 3] + SUITS[(v >> 1) & 3];
