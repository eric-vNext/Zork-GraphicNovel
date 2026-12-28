// HINT: progressive, about the puzzle at hand, and free of side effects.
// The two full playthroughs also check that a hint is available on every turn
// and that solved puzzles stop offering them.
import { afterEach, describe, expect, it } from 'vitest';
import { Game } from '../src/engine/engine';
import { GAMES, selectGame } from '../src/data/games';
import { hintRequest, openSteps, takeCommand } from '../src/engine/hints';
import { Out } from '../src/engine/world';
import { txt } from './testUtils';

afterEach(() => { selectGame(1); });

const chips = (g: Game, cmd: string): string[] =>
  g.execute(cmd).flatMap((e) => (e.type === 'ask' ? e.options : []));

describe('HINT', () => {
  it('climbs from a nudge to the solution, then repeats the solution', () => {
    const g = new Game();
    g.start();
    for (const c of ['n', 'e']) txt(g, c);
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
    expect(hints.shown).toEqual({ 'go:house': 1 });
    expect(txt(g, 'again'), 'AGAIN repeats the game command, not the hint').not.toContain('hint');
  });

  it('is about the room you are in, and moves on when you solve it', () => {
    const g = new Game();
    g.start();
    for (const c of ['n', 'e', 'open window', 'w', 'w']) txt(g, c);
    expect(txt(g, 'hint')).toContain('Finding a light');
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
    expect(other).not.toContain('Finding a light');
    for (let i = 0; i < 10; i++) {
      const t = txt(g, 'different hint');
      if (t.includes('Finding a light')) { expect(t).toContain('hint 2 of 3'); return; }
    }
    throw new Error('never came back around');
  });

  it('gives directions from wherever you are standing', () => {
    const g = new Game();
    g.start();
    expect(txt(g, 'hint')).toContain('start with: NORTH');
    expect(txt(g, 'hint')).toContain('NORTH, SOUTHEAST');
    txt(g, 'n');
    expect(txt(g, 'hint'), 'a new room starts from the first rung').toContain('start with: SOUTHEAST');
  });

  it('is about the dam when you are at the dam, whatever else is unfinished', () => {
    for (const extra of [[], ['BAG-OF-COINS']]) {
      const g = new Game();
      g.start();
      for (const o of ['LAMP', 'SWORD', ...extra]) g.s.locs[o] = 'ADVENTURER';
      g.s.oflags['LAMP'].ONBIT = true;
      g.s.oflags['TRAP-DOOR'].OPENBIT = true;
      g.s.gflags['TROLL-DEAD'] = true;
      for (const r of ['KITCHEN', 'LIVING-ROOM', 'CELLAR', 'TROLL-ROOM']) g.s.touched[r] = true;
      for (const [room, way] of [['DAM-ROOM', 'NORTH'], ['RESERVOIR-SOUTH', 'EAST'], ['DAM-BASE', 'NORTH']]) {
        g.s.here = room;
        const said = txt(g, 'hint');
        expect(said, room).toContain('Powering the dam');
        expect(said, room).toContain(`start with: ${way}`);
      }
    }
  });

  it('sends you back for what a puzzle needs', () => {
    const g = new Game();
    g.start();
    g.s.locs['LAMP'] = 'ADVENTURER';
    g.s.oflags['LAMP'].ONBIT = true;
    g.s.touched['CELLAR'] = true;
    g.s.oflags['TRAP-DOOR'].OPENBIT = true;
    g.s.here = 'TROLL-ROOM';
    expect(txt(g, 'hint')).toContain('Fetching the sword');
  });

  it('names things in words the parser takes', () => {
    const items: Array<[1 | 2, string[]]> = [
      [1, ['EGG', 'CANARY', 'PAINTING', 'BAG-OF-COINS', 'CHALICE', 'BAR', 'TRUNK', 'TRIDENT', 'SKULL',
        'COFFIN', 'SCEPTRE', 'JADE', 'BRACELET', 'DIAMOND', 'EMERALD', 'SCARAB', 'BAUBLE', 'POT-OF-GOLD', 'TORCH',
        'SWORD', 'KNIFE', 'ROPE', 'MATCH', 'BELL', 'BOOK', 'CANDLES', 'GARLIC', 'WRENCH', 'SCREWDRIVER',
        'COAL', 'PUMP', 'SHOVEL', 'LAMP']],
      [2, ['STATUETTE', 'CROWN', 'VIOLIN', 'PEARL', 'COIN', 'STAMP', 'RUBY', 'BILLS', 'PORTRAIT', 'GOLD-KEY',
        'TEAPOT', 'PLACE-MAT', 'LETTER-OPENER', 'NEWSPAPER', 'MATCH', 'BRICK', 'FUSE', 'SWORD', 'CANDY',
        'PALANTIR-1', 'PALANTIR-2', 'PALANTIR-3', 'PALANTIR-4', 'WAND', 'COLLAR', 'LAMP']],
    ];
    for (const [n, objs] of items) for (const o of objs) {
      const g = new Game(n);
      g.start();
      const room = n === 1 ? 'KITCHEN' : 'INSIDE-BARROW';
      g.s.here = room;
      g.s.locs[o] = room;
      delete g.s.oflags[o].INVISIBLE;
      const said = txt(g, takeCommand(o));
      // These two set something off instead, which also means they were understood.
      if (o === 'PALANTIR-1') expect(said).toContain('cage');
      else if (o === 'GOLD-KEY') expect(said).toContain('unicorn');
      else expect(g.s.locs[o], `${takeCommand(o)}: ${said}`).toBe('ADVENTURER');
    }
  });

  it('never sends a flame into the gas', () => {
    const g = new Game();
    g.start();
    Object.assign(g.s.gflags, { 'TROLL-DEAD': true });
    g.s.scoredTakes['JADE'] = true;
    g.s.locs['TORCH'] = 'ADVENTURER';
    g.s.locs['GARLIC'] = 'ADVENTURER';
    g.s.here = 'SMELLY-ROOM';
    for (const step of openSteps(g.s)) expect(step.route?.to, step.id).not.toBe('GAS-ROOM');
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
    g.s.gflags['TROLL-DEAD'] = true;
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
    for (const c of ['n', 'e']) txt(g, c);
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
    it(`Zork ${n}: unique topics, real rooms, a nudge before the answer`, () => {
      const { hints: book, world } = GAMES[n]!;
      const hints = book!.topics;
      expect(new Set(hints.map((t) => t.id)).size).toBe(hints.length);
      for (const t of hints) {
        expect(t.hints.length, t.id).toBeGreaterThanOrEqual(2);
        expect(t.rooms.filter((r) => !world.rooms[r]), t.id).toEqual([]);
        // Prerequisites exist and come earlier, so the chain always ends.
        const earlier = hints.slice(0, hints.indexOf(t)).map((x) => x.id);
        expect((t.after ?? []).filter((id) => !earlier.includes(id)), t.id).toEqual([]);
      }
    });

    it(`Zork ${n}: every room says what to do next`, () => {
      // Rooms you are only ever carried through, or that end the game.
      const skip = ['ZORK3', 'IN-CAGE', 'IN-STREAM', 'SMALL-ROOM', 'VAULT', 'KENNEL', 'TROPHY-ROOM', 'WIZARDS-QUARTERS'];
      for (const room of Object.keys(GAMES[n]!.world.rooms)) {
        if (skip.includes(room)) continue;
        const g = new Game(n);
        g.start();
        g.s.locs['LAMP'] = 'ADVENTURER';
        g.s.oflags['LAMP'].ONBIT = true;
        g.s.here = room;
        expect(openSteps(g.s)[0].id, room).not.toBe('fallback');
      }
    });
  }
});

describe('getting out of the boat', () => {
  // "out" used to bounce between WALK and DISEMBARK until the stack ran out.
  for (const [room, says, aboard] of [
    ['DAM-BASE', 'on your own feet', false],
    ['RIVER-1', 'would be fatal', true],
  ] as const) {
    it(`${room}: ${says}`, () => {
      const g = new Game();
      g.start();
      g.s.here = room;
      g.s.locs['INFLATED-BOAT'] = room;
      g.s.gflags['IN-BOAT'] = true;
      expect(txt(g, 'out')).toContain(says);
      expect(!!g.s.gflags['IN-BOAT']).toBe(aboard);
    });
  }
});
