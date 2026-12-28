// Progressive hints, in the spirit of Infocom's InvisiClues: each puzzle has a
// ladder of hints running from a nudge to the exact commands, and asking again
// climbs one rung. The hint books themselves live in data/zorkN/hints.ts.
//
// HINT is not part of the original games. It is handled ahead of the parser,
// costs no turn, runs no daemons and never touches the RNG, so asking for help
// cannot change how the game plays out.
import { activeGame } from '../data/games';
import type { WorldState } from './types';
import { roomLit } from './world';

export interface HintTopic {
  /** Stable key: saved games remember how far each ladder has been climbed. */
  id: string;
  /** Heading. Shown to the player, so it must not give the answer away. */
  title: string;
  /** Rooms where this is the thing the player is most likely stuck on. */
  rooms: string[];
  /** Has the player met this puzzle? Defaults to having seen one of `rooms`. */
  ready?: (s: WorldState) => boolean;
  done: (s: WorldState) => boolean;
  /** From vaguest to plainest; the last one is the outright solution. */
  hints: string[];
}

/** Saved with the game, so restoring does not lose (or repeat) hints. */
export interface HintProgress {
  /** Rungs already shown, by topic id. */
  shown: Record<string, number>;
  /** The topic last hinted at, and the room it was asked in. */
  topic?: string;
  at?: string;
}

export const seen = (s: WorldState, ...rooms: string[]): boolean =>
  rooms.some((r) => s.here === r || !!s.touched[r]);
/** Has this treasure ever been picked up? (Even if the thief has it now.) */
export const taken = (s: WorldState, obj: string): boolean => !!s.scoredTakes[obj];

const DARKNESS: HintTopic = {
  id: 'darkness',
  title: 'The dark',
  rooms: [],
  ready: (s) => !roomLit(s),
  done: (s) => roomLit(s),
  hints: [
    'This is no place to linger. Something in the dark is hungry.',
    'You need a light source that is actually switched on. Failing that, go back the way you came, quickly.',
    'TURN ON LAMP. If you do not have the lamp, retreat to a lit room and fetch it.',
  ],
};

/** Unsolved puzzles the player has met, most relevant first. */
export function openTopics(s: WorldState): HintTopic[] {
  const open = [DARKNESS, ...(activeGame().hints ?? [])]
    .filter((t) => !t.done(s) && (t.ready ? t.ready(s) : seen(s, ...t.rooms)));
  // Darkness first, then whatever is in this room, then the book's own order.
  const rank = (t: HintTopic) => (t === DARKNESS ? 0 : t.rooms.includes(s.here) ? 1 : 2);
  return open.sort((a, b) => rank(a) - rank(b)); // sort is stable
}

const ASK = /^(?:(?:another|next|more|give me a) )?(?:hints?|clues?)$/i;
const ASK_OTHER = /^(?:a )?different (?:hint|clue)$/i;

/** Is this input a request for a hint, and for the same puzzle or another? */
export function hintRequest(raw: string): 'same' | 'other' | null {
  const text = raw.trim().replace(/[.!?]+$/, '').replace(/\s+/g, ' ');
  return ASK.test(text) ? 'same' : ASK_OTHER.test(text) ? 'other' : null;
}

export interface Hint { title: string; text: string; rung: number; of: number; options: string[] }

export function nextHint(s: WorldState, which: 'same' | 'other'): Hint | null {
  const open = openTopics(s);
  if (!open.length) return null;
  const progress: HintProgress = (s.hints ??= { shown: {} });

  // Stay on one puzzle while the player stands still and keeps asking; walking
  // somewhere else means they are probably stuck on something else.
  const current = open.findIndex((t) => t.id === progress.topic);
  let index = 0;
  if (which === 'other') index = (Math.max(current, 0) + 1) % open.length;
  else if (current >= 0 && progress.at === s.here && open[0] !== DARKNESS) index = current;

  const topic = open[index];
  const of = topic.hints.length;
  const rung = Math.min((progress.shown[topic.id] ?? 0) + 1, of);
  progress.shown[topic.id] = rung;
  progress.topic = topic.id;
  progress.at = s.here;

  const options: string[] = [];
  if (rung < of) options.push('another hint');
  if (open.length > 1) options.push('different hint');
  return { title: topic.title, text: topic.hints[rung - 1], rung, of, options };
}
