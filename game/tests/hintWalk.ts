// Used by the two full playthroughs: at every turn HINT must have something to
// say, and in every new situation its directions are typed into a copy of the
// game to see that they really lead where they claim.
import { expect } from 'vitest';
import { Game } from '../src/engine/engine';
import { openSteps } from '../src/engine/hints';
import { gameNumber } from '../src/data/games';
import { Out } from '../src/engine/world';

const walked = new Set<string>();

export function checkHints(g: Game): void {
  const steps = openSteps(g.s);
  expect(steps.length, `HINT has something to say in ${g.s.here}`).toBeGreaterThan(0);
  expect(steps[0].id, `HINT is specific in ${g.s.here}`).not.toBe('fallback');
  const n = gameNumber() as 1 | 2;
  // The carousel throws you out at random while it spins, and the Low Room
  // always does; the hint says so, but there is no promising where you end up.
  const spinning = n === 2 && !g.s.gflags['CAROUSEL-FLIP-FLAG'];
  for (const { id, route } of steps) {
    const key = `${n} ${g.s.here} ${id} ${route?.commands.join()}`;
    if (!route || walked.has(key)) continue;
    walked.add(key);
    const copy = new Game(n);
    copy.importSave(g.exportSave(), new Out());
    let random = false;
    let log = '';
    for (const c of route.commands) {
      random ||= (spinning && copy.s.here === 'CAROUSEL-ROOM') || copy.s.here === 'MAGNET-ROOM' || c === 'wait';
      if (random) break;
      log += `\n[${copy.s.here}] > ${c}: `;
      log += copy.execute(c).map((e) => (e.type === 'text' ? e.text : '')).join(' ').slice(0, 160);
    }
    if (!random) expect(copy.s.here, `directions "${id}" from ${g.s.here}${log}`).toBe(route.to);
  }
}
