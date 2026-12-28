// HINT: progressive, about the puzzle at hand, and free of side effects.
// The two full playthroughs also check that a hint is available on every turn
// and that solved puzzles stop offering them.
import { afterEach, describe, expect, it } from 'vitest';
import { Game } from '../src/engine/engine';
import { GAMES, selectGame } from '../src/data/games';
import { hintRequest, openTopics } from '../src/engine/hints';
import { Out } from '../src/engine/world';
import { txt } from './testUtils';

afterEach(() => { selectGame(1); });

const chips = (g: Game, cmd: string): string[] =>
  g.execute(cmd).flatMap((e) => (e.type === 'ask' ? e.options : []));

describe('HINT', () => {
  it('climbs from a nudge to the solution, then repeats the solution', () => {
    const g = new Game();
    g.start();
    const rungs = [txt(g, 'hint'), txt(g, 'another hint'), txt(g, 'hint')];
    expect(new Set(rungs).size).toBe(3);
    expect(rungs[0]).toContain('hint 1 of 3');
    expect(rungs[0]).not.toContain('OPEN WINDOW');
    expect(rungs[2]).toContain('OPEN WINDOW');
    expect(txt(g, 'hint')).toBe(rungs[2]);
  });

  it('costs no turn and changes nothing but its own progress', () => {
    const g = new Game();
    g.start();
    txt(g, 'open mailbox');
    const before = JSON.parse(g.exportSave());
    txt(g, 'hint');
    const { hints, ...after } = JSON.parse(g.exportSave());
    expect(after).toEqual(before);
    expect(hints.shown).toEqual({ house: 1 });
    expect(txt(g, 'again'), 'AGAIN repeats the game command, not the hint').not.toContain('hint');
  });

  it('is about the room you are in, and moves on when you solve it', () => {
    const g = new Game();
    g.start();
    for (const c of ['n', 'e', 'open window', 'w', 'w']) txt(g, c);
    expect(txt(g, 'hint')).toContain('Equipping yourself');
    txt(g, 'take lamp');
    expect(txt(g, 'hint')).toContain('The way underground');
  });

  it('can switch puzzles and come back to where it left off', () => {
    const g = new Game();
    g.start();
    for (const c of ['n', 'e', 'open window', 'w', 'w']) txt(g, c);
    expect(chips(g, 'hint')).toEqual(['another hint', 'different hint']);
    const other = txt(g, 'different hint');
    expect(other).toContain('hint 1 of');
    expect(other).not.toContain('Equipping yourself');
    for (let i = 0; i < 10; i++) {
      const t = txt(g, 'different hint');
      if (t.includes('Equipping yourself')) { expect(t).toContain('hint 2 of 3'); return; }
    }
    throw new Error('never came back around');
  });

  it('puts darkness ahead of everything', () => {
    const g = new Game();
    g.start();
    g.s.here = 'CYCLOPS-ROOM';
    expect(txt(g, 'hint')).toContain('The dark');
  });

  it('works in the Loud Room and leaves a pending question open', () => {
    const g = new Game();
    g.start();
    g.s.locs['LAMP'] = 'ADVENTURER';
    g.s.oflags['LAMP'].ONBIT = true;
    g.s.here = 'LOUD-ROOM';
    expect(txt(g, 'hint')).toContain('The Loud Room');

    const h = new Game();
    h.start();
    txt(h, 'open');
    txt(h, 'hint');
    expect(txt(h, 'mailbox')).toContain('reveals a leaflet');
  });

  it('survives save and restore, and old saves without hints load', () => {
    const g = new Game();
    g.start();
    const fresh = g.exportSave();
    txt(g, 'hint');
    const json = g.exportSave();
    g.importSave(fresh, new Out());
    expect(txt(g, 'hint')).toContain('hint 1 of 3');
    g.importSave(json, new Out());
    expect(txt(g, 'hint')).toContain('hint 2 of 3');
  });

  it('only claims the phrases that ask for one', () => {
    for (const p of ['hint', 'HINTS', 'clue', 'another hint', 'give me a hint.']) expect(hintRequest(p)).toBe('same');
    expect(hintRequest('different hint')).toBe('other');
    for (const p of ['take hint', 'hint at troll', 'help']) expect(hintRequest(p)).toBe(null);
  });
});

describe('the hint books', () => {
  for (const n of [1, 2] as const) {
    it(`Zork ${n}: unique topics, real rooms, at least three rungs`, () => {
      const { hints = [], world } = GAMES[n]!;
      expect(new Set(hints.map((t) => t.id)).size).toBe(hints.length);
      for (const t of hints) {
        expect(t.hints.length, t.id).toBeGreaterThanOrEqual(3);
        expect(t.rooms.filter((r) => !world.rooms[r]), t.id).toEqual([]);
      }
    });

    it(`Zork ${n}: a new game gives away nothing but the first puzzle`, () => {
      const g = new Game(n);
      expect(openTopics(g.s).map((t) => t.id).filter((id) => id !== 'darkness')).toHaveLength(1);
    });
  }
});
