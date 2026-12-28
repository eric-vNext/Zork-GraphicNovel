// Progressive hints, in the spirit of Infocom's InvisiClues, but aware of the
// game in progress. HINT answers "what should I do next?" from any room:
//
//  - if there is a puzzle here, it climbs that puzzle's ladder of hints, from
//    a nudge to the exact commands;
//  - if there is something here worth picking up, it says so;
//  - otherwise it names the next goal in the game's plan and gives directions
//    to it, by way of anything the player still needs to fetch.
//
// The plans live in data/zorkN/hints.ts. HINT is not part of the original
// games: it is handled ahead of the parser, costs no turn, runs no daemons and
// never touches the RNG, so asking cannot change how the game plays out.
import { activeGame } from '../data/games';
import type { WorldState } from './types';
import {
  DATA, contents, fset$, inPlayer, inventory, objDef, objectProvidesLight, playerVehicle,
  roomFlag, roomLit, roomMunged, roomOf,
} from './world';

export interface HintTopic {
  /** Stable key: saved games remember how far each ladder has been climbed. */
  id: string;
  /** Heading for the puzzle itself. */
  title: string;
  /** What the player is trying to achieve, and why. Always shown first. */
  lead: string;
  /** Rooms where this topic's hints apply; directions lead to the first reachable one. */
  rooms: string[];
  /** Which part of the map this belongs to; see `HintBook.cargo`. */
  area?: string;
  /** Things to be carrying before setting off. */
  bring?: (s: WorldState) => string[];
  /** Can it be attempted yet? Until then it is never offered as a goal. */
  needs?: (s: WorldState) => boolean;
  /** Topics that have to be solved first: what to do here while it is blocked. */
  after?: string[];
  /** Is it relevant while standing in one of `rooms`? Defaults to yes. */
  ready?: (s: WorldState) => boolean;
  /** Only ever offered in its own rooms, never as somewhere to go. */
  localOnly?: boolean;
  /** Not needed to win: while here, mention it only after the real goal. */
  optional?: boolean;
  done: (s: WorldState) => boolean;
  /** From vaguest to plainest; the last one is the outright solution. */
  hints: string[];
}

/** A way between rooms that is not a plain exit, or that needs preparation. */
export interface Shortcut {
  from: string;
  to: string;
  /** Commands to type, given the current state; null when it is not usable. */
  via: (s: WorldState) => string[] | null;
  note?: string;
  /** Higher means less attractive than walking (which costs 1 a room). */
  cost?: number;
}

export interface HintBook {
  /** In the order a sensible first playthrough would tackle them. */
  topics: HintTopic[];
  shortcuts: Shortcut[];
  /** Rooms directions must not pass through (the destination is allowed). */
  avoid: (s: WorldState, room: string) => boolean;
  /** Rooms it would be fatal to walk into right now, even to finish there. */
  deadly?: (s: WorldState, room: string) => boolean;
  /** Extra advice for a route that passes through a room. */
  roomNote?: (s: WorldState, room: string) => string | null;
  /** Treasure that wants taking home before moving on to another area. */
  cargo?: {
    home: string;
    title: string;
    /** Each treasure's area: it is not worth going home until that is finished. */
    areas: Record<string, string>;
    carrying: (s: WorldState) => string[];
    /** Treasures found once, but now lying about somewhere other than home. */
    strays: (s: WorldState) => string[];
  };
  /** Shown only if there is truly nothing better to say. */
  fallback: string[];
}

/** Saved with the game, so restoring does not lose (or repeat) hints. */
export interface HintProgress {
  /** Rungs already shown, by step id. */
  shown: Record<string, number>;
  /** The step last hinted at, and the room it was asked in. */
  topic?: string;
  at?: string;
}

export const seen = (s: WorldState, ...rooms: string[]): boolean =>
  rooms.some((r) => s.here === r || !!s.touched[r]);
/** Has this treasure ever been picked up? (Even if the thief has it now.) */
export const taken = (s: WorldState, obj: string): boolean => !!s.scoredTakes[obj];

// ---- directions -------------------------------------------------------------

const DIR_WORDS: Record<string, string> = {
  NORTH: 'north', SOUTH: 'south', EAST: 'east', WEST: 'west',
  NE: 'northeast', NW: 'northwest', SE: 'southeast', SW: 'southwest',
  UP: 'up', DOWN: 'down', IN: 'in', OUT: 'out',
};

export interface Leg { to: string; commands: string[]; note?: string }

function legsFrom(s: WorldState, book: HintBook, from: string): Array<Leg & { cost: number }> {
  const legs: Array<Leg & { cost: number }> = [];
  for (const [dir, ex] of Object.entries(DATA.rooms[from].exits)) {
    if (!DIR_WORDS[dir] || !ex.to || ex.per) continue;
    if (ex.ifFlag === 'EMPTY-HANDED' ? inventory(s).length > 0
      : ex.ifFlag === 'COFFIN-CURE' ? inPlayer(s, 'COFFIN')
      : ex.ifFlag ? !s.gflags[ex.ifFlag]
      : ex.ifDoor ? !fset$(s, ex.ifDoor, 'OPENBIT') : false) continue;
    legs.push({ to: ex.to, commands: [DIR_WORDS[dir]], cost: 1 });
  }
  for (const c of book.shortcuts) {
    if (c.from !== from) continue;
    const commands = c.via(s);
    if (commands) legs.push({ to: c.to, commands, note: c.note, cost: c.cost ?? commands.length });
  }
  return legs.filter((l) => roomFlag(s, l.to, 'RLANDBIT') && !roomMunged(s, l.to));
}

/** The cheapest way to walk to a room right now, or null if there is none. */
export function findRoute(s: WorldState, to: string): Leg[] | null {
  const book = activeGame().hints;
  if (!book) return null;
  const best = new Map<string, { cost: number; from?: string; leg?: Leg }>([[s.here, { cost: 0 }]]);
  const settled = new Set<string>();
  for (;;) {
    let cur: string | undefined;
    for (const [room, b] of best) {
      if (!settled.has(room) && (cur === undefined || b.cost < best.get(cur)!.cost)) cur = room;
    }
    if (cur === undefined) return null;
    if (cur === to) break;
    settled.add(cur);
    for (const leg of legsFrom(s, book, cur)) {
      if (book.deadly?.(s, leg.to) || (leg.to !== to && book.avoid(s, leg.to))) continue;
      const cost = best.get(cur)!.cost + leg.cost;
      if (cost < (best.get(leg.to)?.cost ?? Infinity)) best.set(leg.to, { cost, from: cur, leg });
    }
  }
  const route: Leg[] = [];
  for (let b = best.get(to)!; b.leg; b = best.get(b.from!)!) route.unshift(b.leg);
  // Out of the bucket (or beached boat) before walking anywhere.
  if (route.length && playerVehicle(s) && roomFlag(s, s.here, 'RLANDBIT')) route[0] = { ...route[0], commands: ['out', ...route[0].commands] };
  return route;
}

const upper = (commands: string[]) => commands.map((c) => c.toUpperCase()).join(', ');
/** "the Kitchen", but plain "Behind House". */
function roomName(room: string): string {
  const name = DATA.rooms[room].desc.replace(/^The /, '');
  return /^(Behind|(North|South|East|West) of|On|Up|Inside) /.test(name) ? name : `the ${name}`;
}
const itemName = (obj: string) => objDef(obj).desc ?? obj.toLowerCase();
const list = (names: string[]) =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;

// ---- what to do next --------------------------------------------------------

export interface Step {
  id: string;
  title: string;
  rungs: string[];
  /** Where the directions lead, and what to type to get there. */
  route?: { to: string; commands: string[] };
}

const LIGHTS = ['LAMP', 'TORCH'];
const hasLight = (s: WorldState) =>
  LIGHTS.some((o) => inPlayer(s, o) && !fset$(s, o, 'RMUNGBIT'))
  || inventory(s).some((o) => objectProvidesLight(s, o));

function heldByThief(s: WorldState, obj: string): boolean {
  for (let p = s.locs[obj]; p; p = s.locs[p]) if (p === 'THIEF' || p === 'WIZARD') return true;
  return false;
}

/** Things a topic calls for that the player lacks but could go and get. */
function missing(s: WorldState, topic: HintTopic): string[] {
  return (topic.bring?.(s) ?? []).filter((o) => !inPlayer(s, o) && roomOf(s, o) && !heldByThief(s, o));
}

/** "It is in the X" when an object is inside something other than the room. */
function inside(s: WorldState, obj: string): string {
  const box = s.locs[obj];
  return box && !DATA.rooms[box] && box !== 'ADVENTURER' && !fset$(s, box, 'SURFACEBIT')
    ? ` It is in the ${itemName(box)}, so you may need to open that first.` : '';
}

/** TAKE it, in words the parser knows: not every description is one. */
export function takeCommand(obj: string): string {
  const { synonyms = [], adjectives = [] } = objDef(obj);
  const words = itemName(obj).toUpperCase().split(/[^A-Z]+/);
  const noun = [...words].reverse().find((w) => synonyms.includes(w)) ?? synonyms[0];
  const adjective = words.find((w) => adjectives.includes(w) && w !== noun);
  return ['TAKE', adjective, noun].filter(Boolean).join(' ');
}

/** Directions to a room, as a nudge and then as the full route. */
function travel(s: WorldState, id: string, title: string, why: string, to: string, then = ''): Step | null {
  let route = findRoute(s, to);
  if (!route?.length) return null;
  // Never send anyone into the dark without a light.
  if (!hasLight(s) && route.some((l) => !roomLit(s, l.to))) {
    const lamp = roomOf(s, 'LAMP');
    const usable = lamp && !heldByThief(s, 'LAMP') && !fset$(s, 'LAMP', 'RMUNGBIT');
    if (usable && lamp === s.here) {
      return { id: 'take-light', title: 'You need a light', rungs: ['Do not leave your lamp behind: it is dark where you are going. TAKE LAMP.'] };
    }
    const toLamp = usable ? findRoute(s, lamp) : null;
    if (toLamp?.length) {
      route = toLamp;
      to = lamp!;
      title = 'You need a light';
      why = `It is too dark to go much further without your lamp. It is in ${roomName(to)}.`;
      then = ` Then ${takeCommand('LAMP')}.`;
    }
  }
  const book = activeGame().hints!;
  // Say it as part of the directions: a step in the dark can be fatal.
  if (!hasLitLight(s) && inPlayer(s, 'LAMP') && !fset$(s, 'LAMP', 'RMUNGBIT')
    && [s.here, ...route.map((l) => l.to)].some((r) => !roomLit(s, r))) {
    route[0] = { ...route[0], commands: ['turn on lamp', ...route[0].commands] };
  }
  const first = route[0];
  const notes = new Set<string>();
  for (const [i, leg] of route.entries()) {
    if (leg.note) notes.add(leg.note);
    const note = i < route.length - 1 && book.roomNote?.(s, leg.to);
    if (note) notes.add(note);
  }
  const hereNote = book.roomNote?.(s, s.here);
  if (hereNote) notes.add(hereNote);
  const tail = [...notes].map((n) => ` ${n}`).join('');
  return {
    id, title, route: { to, commands: route.flatMap((l) => l.commands) },
    rungs: [
      `${why} From here, start with: ${upper(first.commands)}.${[...new Set([hereNote, first.note])].filter(Boolean).map((n) => ` ${n}`).join('')}`,
      `The way to ${roomName(to)}: ${upper(route.flatMap((l) => l.commands))}.${tail}${then}`,
    ],
  };
}

const hasLitLight = (s: WorldState) => inventory(s).some((o) => objectProvidesLight(s, o));

/** Going after something the player needs, or picking it up if it is here. */
function fetch(s: WorldState, obj: string, why: string): Step | null {
  const at = roomOf(s, obj)!;
  const name = itemName(obj);
  if (at === s.here) {
    return {
      id: `fetch:${obj}`, title: `The ${name}`,
      rungs: [`${why} It is right here.`, `${takeCommand(obj)}.${inside(s, obj)}`],
    };
  }
  return travel(s, `fetch:${obj}`, `Fetching the ${name}`, why, at, ` Then ${takeCommand(obj)}.${inside(s, obj)}`);
}

/** The step that moves a topic elsewhere forward: fetch for it, or go to it. */
function toward(s: WorldState, topic: HintTopic): Step | null {
  const lacking = missing(s, topic);
  for (const obj of lacking) {
    const step = fetch(s, obj, `${topic.lead} For that you will want the ${itemName(obj)}.`);
    if (step) return step;
  }
  if (topic.rooms.includes(s.here)) return null;
  for (const room of topic.rooms) {
    const step = travel(s, `go:${topic.id}`, topic.title, topic.lead, room);
    if (step) return step;
  }
  return null;
}

const available = (s: WorldState, t: HintTopic) => !t.done(s) && !t.localOnly && (t.needs?.(s) ?? true);

/**
 * The step that unlocks a blocked topic, following the chain back a little way:
 * any further and it no longer seems to be about the room the player is in.
 */
function unlocking(s: WorldState, book: HintBook, topic: HintTopic, depth = 2): Step | null {
  if (!depth) return null;
  for (const id of topic.after ?? []) {
    const before = book.topics.find((t) => t.id === id);
    if (!before || before.done(s)) continue;
    const step = available(s, before) ? toward(s, before) : unlocking(s, book, before, depth - 1);
    if (step) return step;
  }
  return null;
}

/** How many extra moves fetching something is reckoned to cost. */
const ERRAND = 10;
/** Close enough to be worth doing on the way home with treasure. */
const NEARBY = 4;

/** The nearest thing in the plan that can actually be reached from here. */
function nextGoal(s: WorldState, book: HintBook): Step | null {
  const cargo = book.cargo;
  const carrying = cargo?.carrying(s) ?? [];
  const goHome = (): Step | null => {
    if (!cargo || !carrying.length || s.here === cargo.home) return null;
    return travel(s, 'home', cargo.title,
      `You have treasure to put away safely: the ${list(carrying.map(itemName))}. Take it to ${roomName(cargo.home)}.`,
      cargo.home);
  };
  // Whatever is closest comes first, so that the advice is about where the
  // player is; the plan's order only breaks ties. Errands count as further off.
  const goals = book.topics.flatMap((topic) => {
    const step = available(s, topic) ? toward(s, topic) : null;
    if (!step) return [];
    const distance = (step.route?.commands.length ?? 0) + (step.id.startsWith('go:') ? 0 : ERRAND);
    return [{ topic, step, distance }];
  }).sort((x, y) => x.distance - y.distance);
  // Finish what is nearby, or in the same area, before trekking home.
  const areas = new Set(carrying.map((o) => cargo!.areas[o]));
  const handy = goals.find((g) => !carrying.length || g.distance <= NEARBY || areas.has(g.topic.area ?? ''));
  const step = handy?.step ?? goHome() ?? goals[0]?.step;
  if (step) return step;
  for (const obj of cargo?.strays(s) ?? []) {
    const stray = roomOf(s, obj) && !heldByThief(s, obj)
      ? fetch(s, obj, `The ${itemName(obj)} still has to go in the trophy case.`) : null;
    if (stray) return stray;
  }
  return null;
}

/** Undisturbed things in this room that a later puzzle will call for. */
function usefulHere(s: WorldState, book: HintBook): Step | null {
  const wanted = new Set(book.topics.filter((t) => !t.done(s)).flatMap((t) => t.bring?.(s) ?? []));
  const here: string[] = [];
  const look = (holder: string) => {
    for (const o of contents(s, holder)) {
      if (fset$(s, o, 'INVISIBLE') || fset$(s, o, 'ACTORBIT')) continue;
      if (wanted.has(o) && s.locs[o] === objDef(o).in) here.push(o);
      if (!wanted.has(o)) look(o); // the egg is not for opening yet
    }
  };
  look(s.here);
  if (!here.length) return null;
  return {
    id: `useful:${s.here}`, title: 'Worth taking',
    rungs: [
      'Something in this room will be needed later. Look around, and inside things.',
      `Useful here: ${here.map((o) => `the ${itemName(o)}${s.locs[o] === s.here || fset$(s, s.locs[o]!, 'SURFACEBIT') ? '' : ` (in the ${itemName(s.locs[o]!)})`}`).join(', ')}. Take what you can carry.`,
    ],
  };
}

const DARKNESS: Step = {
  id: 'darkness',
  title: 'The dark',
  rungs: [
    'Do not linger: something in the dark is hungry. You need a light that is actually switched on.',
    'TURN ON LAMP. If you do not have the lamp, go back the way you came, quickly.',
  ],
};

/** Everything HINT could talk about right now, most relevant first. */
export function openSteps(s: WorldState): Step[] {
  const book = activeGame().hints;
  if (!book || s.won) return [];
  const steps: Step[] = [];
  const add = (step: Step | null) => {
    if (step && !steps.some((x) => x.id === step.id)) steps.push(step);
  };
  if (!roomLit(s)) add(DARKNESS);
  const later: Step[] = [];
  for (const t of book.topics) {
    if (t.done(s) || !t.rooms.includes(s.here) || !(t.ready?.(s) ?? true)) continue;
    const rungs = t.hints.map((h, i) => (i ? h : `${t.lead} ${h}`));
    const step: Step = { id: t.id, title: t.title, rungs };
    if (t.optional || !(t.needs?.(s) ?? true)) { later.push(step); continue; }
    const lacking = missing(s, t);
    if (lacking.length) {
      rungs[0] += ` You do not have everything you need: the ${list(lacking.map(itemName))}.`;
      add(toward(s, t)); // how to get it comes first
    }
    add(step);
  }
  const useful = usefulHere(s, book);
  // Mention what is lying here once; after that, assume it was left on purpose.
  if (useful && (s.hints?.shown[useful.id] ?? 0) < useful.rungs.length) add(useful);
  // Standing at a puzzle that cannot be solved yet: say what would unlock it.
  for (const t of book.topics) {
    if (t.done(s) || !t.rooms.includes(s.here)) continue;
    if ((t.needs?.(s) ?? true) && (t.ready?.(s) ?? true)) continue;
    add(unlocking(s, book, t));
  }
  add(nextGoal(s, book));
  later.forEach(add);
  for (const t of book.topics) {
    if (available(s, t) && seen(s, ...t.rooms)) add(toward(s, t));
  }
  if (!steps.length) add({ id: 'fallback', title: 'What to do next', rungs: book.fallback });
  return steps;
}

// ---- the command ------------------------------------------------------------

const ASK = /^(?:(?:another|next|more|give me a) )?(?:hints?|clues?)$/i;
const ASK_OTHER = /^(?:a )?different (?:hint|clue)$/i;

/** Is this input a request for a hint, and for the same puzzle or another? */
export function hintRequest(raw: string): 'same' | 'other' | null {
  const text = raw.trim().replace(/[.!?]+$/, '').replace(/\s+/g, ' ');
  return ASK.test(text) ? 'same' : ASK_OTHER.test(text) ? 'other' : null;
}

export interface Hint { title: string; text: string; rung: number; of: number; options: string[] }

export function nextHint(s: WorldState, which: 'same' | 'other'): Hint | null {
  const progress: HintProgress = (s.hints ??= { shown: {} });
  const steps = openSteps(s);
  if (!steps.length) return null;

  // Stay on one thing while the player stands still and keeps asking.
  const moved = progress.at !== s.here;
  const current = moved ? -1 : steps.findIndex((t) => t.id === progress.topic);
  let index = 0;
  if (which === 'other') index = (Math.max(current, 0) + 1) % steps.length;
  else if (current >= 0 && steps[0] !== DARKNESS) index = current;

  const step = steps[index];
  const of = step.rungs.length;
  // Directions are different in every room, so they start again in each.
  if (moved) {
    for (const id of Object.keys(progress.shown)) if (/^(go|fetch|home)\b/.test(id)) delete progress.shown[id];
  }
  const rung = Math.min((progress.shown[step.id] ?? 0) + 1, of);
  progress.shown[step.id] = rung;
  progress.topic = step.id;
  progress.at = s.here;

  const options: string[] = [];
  if (rung < of) options.push('another hint');
  if (steps.length > 1) options.push('different hint');
  return { title: step.title, text: step.rungs[rung - 1], rung, of, options };
}
