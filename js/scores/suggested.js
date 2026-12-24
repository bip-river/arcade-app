export const SUGGESTED = {
  klondike: 'anthem',
  freecell: 'nocturne',
  pyramid: 'cathedral',
  golf: 'harbour',
  spider: 'parlour',
  mines: 'walnut',
  2048: 'neon',
  mahjong: 'pavilion',
  pipes: 'gardenatdusk',
  blocks: 'stack',
  labyrinth: 'pastorale',
  tictactoe: 'pizzicato',
  catmouse: 'silentpicture',
  slide: 'workshop',
  sudoku: 'blueglaze',
  nonogram: 'parlour',
  bubbles: 'fizz',
  chimes: 'snowfall',
  walls: 'rosewindow',
  pinball: 'clockwork',
  powder: 'snowfall',
  marblerun: 'clockwork',
  escape: 'lantern',
  dominoes: 'ivory',
  checkers: 'frontporch',
  reversi: 'stillwater',
  liarsdice: 'tavern',
  hearts: 'parlour',
  blueribbon: 'noir',
  chess: 'invention',
  go: 'stillwater',
  backgammon: 'courtyard',
};

export const PLAY_SUGGESTED = 'all';

export const gameKey = game => 'opt:score:' + game;

export function scoreFor(game, get, known, mode = PLAY_SUGGESTED) {
  const ok = id => (id === '' || known(id) ? id : null);
  if (game) {
    const own = get(gameKey(game), null);
    if (typeof own === 'string' && ok(own) != null) return own;
  }
  const global = get('opt:score', '');
  const picked = typeof global === 'string' && known(global) ? global : '';
  const hint = game && SUGGESTED[game] && known(SUGGESTED[game]) ? SUGGESTED[game] : '';
  if (hint && (mode === 'all' || (mode === 'new' && !picked && !get('opt:scored', false)))) return hint;
  return picked;
}

export function keyFor(game) { return game ? gameKey(game) : 'opt:score'; }
