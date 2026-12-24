const tap = f => [f, 'tap'];
const app = f => [f, 'app'];

const ENDS = { win: app('success'), over: app('error'), invalid: app('warning') };
const CARDS = { ...ENDS, deal: app('soft') };

export const FEEL = {
  klondike: { ...CARDS, card: tap('light'), home: tap('medium'), flip: tap('light'), draw: tap('light'), gather: tap('soft'), water: tap('soft') },
  freecell: { ...CARDS, card: tap('light'), home: tap('medium') },
  pyramid: { ...CARDS, pair: tap('medium'), single: tap('medium'), draw: tap('light'), gather: tap('soft') },
  golf: { ...CARDS, chain: tap('light'), draw: tap('light') },
  spider: { ...CARDS, card: tap('light'), flip: tap('light'), draw: tap('light'), clear: app('success') },
  mines: { ...ENDS, dig: tap('light'), clear: tap('medium'), boom: tap('heavy'), flag: tap('rigid'), unflag: tap('soft') },
  2048: { ...ENDS, slide: app('light'), merge: app('medium') },
  mahjong: { ...CARDS, match: tap('medium') },
  pipes: { ...ENDS, lay: tap('light'), flow: app('soft'), clear: app('success') },
  blocks: { ...ENDS, turn: tap('select'), land: app('medium'), rows: app('heavy'), level: app('success') },
  labyrinth: { ...ENDS, roll: app('select'), knock: app('rigid'), drop: app('heavy') },
  pinball: { ...ENDS, plunge: tap('medium'), bumper: app('rigid'), sling: app('light'), target: app('medium'), bank: app('success'), climb: app('medium'), loop: app('medium'), drain: app('heavy'), tilt: app('error'), saved: app('soft'), chart: app('success') },
  tictactoe: { ...ENDS, mark: tap('medium'), reply: app('soft') },
  catmouse: { ...ENDS, scurry: app('select'), push: tap('medium'), pen: tap('heavy') },
  slide: { ...ENDS, shift: app('light') },
  sudoku: { ...ENDS, digit: tap('light') },
  nonogram: { ...ENDS, stitch: tap('light'), tack: tap('soft') },
  bubbles: { ...ENDS, shoot: tap('light'), pop: app('medium'), clear: app('success') },
  chimes: { ...ENDS, chime: app('light'), paddle: app('soft'), miss: app('heavy'), encore: app('success'), extra: app('medium') },
  walls: { ...ENDS, set: app('light'), fence: app('medium'), crack: app('warning'), cleared: app('success') },
  powder: { ...ENDS, carve: app('soft'), close: app('rigid'), milepost: app('medium') },
  marblerun: { ...ENDS, stud: app('select'), bump: app('rigid'), ring: app('medium'), clear: app('success') },
  escape: { ...ENDS, key: app('light'), door: app('medium'), lever: app('soft'), locked: app('warning'), stairs: app('success') },
  dominoes: { ...ENDS, deal: app('soft'), domino: tap('medium'), draw: tap('light') },
  checkers: { ...ENDS, step: tap('light'), jump: tap('medium'), crown: tap('heavy') },
  liarsdice: { ...ENDS, deal: tap('medium'), draw: tap('light') },
  hearts: { ...CARDS, trick: tap('light'), take: app('soft'), gather: app('soft') },
  chess: { ...ENDS, chess: tap('medium') },
  reversi: { ...ENDS, reversi: tap('medium') },
  go: { ...ENDS, stone: tap('medium') },
  backgammon: { ...ENDS, move: tap('light'), bear: tap('medium'), dice: app('rigid') },
  belldrops: {},
  blueribbon: { ...ENDS, card: app('light'), home: app('medium') },
};

export const tapped = game => Object.keys(FEEL[game] || {}).filter(k => FEEL[game][k][1] === 'tap');
export const feelOf = (game, name) => ((FEEL[game] || {})[name] || [''])[0];
