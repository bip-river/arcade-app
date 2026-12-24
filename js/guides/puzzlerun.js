
const ok = (P, i) => P.line[i].split('|').map(s => s.trim());

export function puzzleTitle(guide, n, word = 'puzzle') {
  const P = guide.lessons[n], L = guide.levels[P.level];
  return `${L.name} ${word} ${P.n + 1} of ${L.puzzles.length}: ${P.title}`;
}

export function withPuzzles(levels) {
  const out = levels.map((L, i) => ({ ...L, puzzles: (L.puzzles || []).map((p, k) => ({ ...p, level: i, n: k })) }));
  return { levels: out, tips: out.flatMap(L => L.tips), lessons: out.flatMap(L => L.puzzles) };
}

export class PuzzleRun {
  constructor(shell, guide, n, game) {
    this.shell = shell; this.guide = guide; this.n = n; this.game = game;
    this.P = guide.lessons[n];
    this.step = 0;
    this.title = puzzleTitle(guide, n);
    this.bar(this.P.ask, [{ label: 'Stop', onTap: () => game.end() }]);
  }
  bar(text, actions, good) { this.shell.lesson({ title: this.title, text, actions, good }); }
  get yours() { return this.step >= 0 && this.step % 2 === 0; }

  moved(key) {
    if (this.step < 0) return;
    const P = this.P;
    if (!ok(P, this.step).includes(key)) {
      this.step = -1;
      this.bar(P.wrong, [{ label: 'Stop', onTap: () => this.game.end() }, { label: 'Try again', primary: true, onTap: () => this.game.restart() }]);
      if (this.game.wrong) this.game.wrong();
      return 'wrong';
    }
    this.step++;
    if (this.step >= P.line.length) {
      this.step = -1;
      const next = this.n + 1 < this.guide.lessons.length;
      this.bar(P.right, [
        { label: 'Done', onTap: () => this.game.end() },
        next ? { label: 'Next puzzle', primary: true, onTap: () => this.game.next(this.n + 1) }
          : { label: 'Back to guide', primary: true, onTap: () => { this.game.end(); this.shell.guide(this.game.guideId); } },
      ], true);
      return 'done';
    }
    if (this.step % 2) {
      const key2 = ok(P, this.step)[0], step = this.step;
      setTimeout(() => { if (this.step === step) this.game.play(key2); }, 650);
      return 'reply';
    }
    return 'next';
  }
}
