// Default verb handlers and movement (ports gverbs.zil), with the ZIL dispatch
// order: room action -> object specials -> default handler.
import type { Ctx } from './ctx';
import { pickOne, YUKS, HO_HUM } from './ctx';
import { jigsUp } from './death';
import {
  objAction as z1ObjAction,
  roomAction as z1RoomAction,
  specialExit as z1SpecialExit,
} from './specials';

// ACTION routines are per game. 26 objects share a name between Zork I and
// Zork II — five of them with Zork I handlers — so one global table would fire
// Zork I's dam leak on Zork II's leak. The Zork I tables are the default only
// because Zork I is game 1; a game that ships its own overrides them wholesale.
function objAction(ctx: Ctx, obj?: string): boolean {
  const sp = activeGame().specials;
  return sp ? sp.objAction(ctx, obj) : z1ObjAction(ctx, obj);
}
function roomAction(ctx: Ctx, room: string, phase: 'enter' | 'end' | 'beg', dir?: string): boolean {
  const sp = activeGame().specials;
  return sp ? sp.roomAction(ctx, room, phase, dir) : (phase === 'beg' ? false : z1RoomAction(ctx, room, phase));
}
function specialExit(ctx: Ctx, per: string, dir?: string): string | null {
  const sp = activeGame().specials;
  return sp ? sp.specialExit(ctx, per, dir) : z1SpecialExit(ctx, per);
}
import { describeRoom, listInventory, containerListing, cap } from './describe';
import { dynamicRoomDesc } from './specialDescs';
import { ITEM_ART } from '../data/presentation';
import { gameNumber, activeGame } from '../data/games';
import * as spells from './spells';
import {
  DATA, roomDef, objDef, fset, fclear, fset$, moveObj, removeObj, contents, locOf,
  inPlayer, roomOf, roomLit, reachable, loadWeight, objWeight, theName, aName,
  PLAYER, inventory, roomMunged, playerVehicle, vehicleType, roomFlag, grueRepelled,
} from './world';

const TREASURE_ROOM_SAFE = 'TREASURE-ROOM';

export function goTo(ctx: Ctx, dir: string): void {
  const { s, out } = ctx;
  // An actor told to walk moves itself; the player stays where they are and
  // only hears about it (GOTO's WINNER arm, gverbs.zil).
  if (ctx.winner !== PLAYER) { walkActor(ctx, dir); return; }
  // "out" / "get out" while riding is V-DISEMBARK, not a compass move: the
  // parser folds both spellings into a walk (gsyntax.zil:481).
  if (dir === 'OUT' && playerVehicle(s) && !roomDef(s.here).exits['OUT']) {
    perform({ ...ctx, verb: 'exit', dobj: undefined });
    return;
  }
  // A room's M-BEG arm may redirect the move before the exit is resolved —
  // Zork II's carousel scrambles compass directions while it turns.
  const intercept = activeGame().specials?.beforeWalk?.(ctx, dir);
  if (intercept?.stop) return;
  if (intercept?.dir && intercept.dir !== dir) { goTo(ctx, intercept.dir); return; }
  // the final threshold: west/in from the barrow forecourt ends the game
  if (s.here === 'STONE-BARROW' && (dir === 'WEST' || dir === 'IN')) {
    ctx.winGame();
    return;
  }
  if (s.here === 'SLIDE-ROOM' && dir === 'DOWN') {
    out.emit({ type: 'panel', key: 'events/slide-ride' });
    out.emit({ type: 'sfx', name: 'slide-whoosh' });
  }
  const r = roomDef(s.here);
  let ex = r.exits[dir];
  // boat constraints
  if (s.gflags['IN-BOAT']) {
    if (dir === 'LAND' || (ex && ex.to && !String(s.here).startsWith('RIVER') && !['RESERVOIR', 'IN-STREAM'].includes(s.here))) {
      // allow landing via LAND exits; other movement from shore rooms while in boat:
    }
    if (!['RIVER-1', 'RIVER-2', 'RIVER-3', 'RIVER-4', 'RIVER-5', 'RESERVOIR', 'IN-STREAM'].includes(s.here)) {
      if (dir !== 'LAND') { out.tell("Read the label for the boat's instructions."); return; }
    }
  }
  if (!ex) {
    if (dir === 'LAND' && s.gflags['IN-BOAT']) { out.tell('There\'s no place to land here.'); return; }
    out.tell("You can't go that way.");
    return;
  }
  if (ex.msg && !ex.to && !ex.per) { out.tell(ex.msg.replace(/\n/g, ' ')); return; }
  if (ex.per) {
    const dest = specialExit(ctx, ex.per, dir);
    if (dest) enterRoom(ctx, dest);
    return;
  }
  if (ex.ifFlag) {
    // computed pseudo-flags from the source
    const val =
      ex.ifFlag === 'EMPTY-HANDED' ? inventory(s).length === 0 :
      ex.ifFlag === 'COFFIN-CURE' ? !inPlayer(s, 'COFFIN') :
      !!s.gflags[ex.ifFlag];
    if (!val) {
      if (ex.elseMsg) out.tell(ex.elseMsg.replace(/\n/g, ' '));
      else out.tell('You can\'t go that way.');
      return;
    }
  }
  if (ex.ifDoor && !fset$(s, ex.ifDoor, 'OPENBIT')) {
    out.tell(ex.elseMsg?.replace(/\n/g, ' ') ?? `The ${objDef(ex.ifDoor)?.desc ?? 'door'} is closed.`);
    return;
  }
  // reservoir crossing depends on tide
  if ((s.here === 'RESERVOIR-SOUTH' && dir === 'NORTH') || (s.here === 'RESERVOIR-NORTH' && dir === 'SOUTH')) {
    if (!s.gflags['LOW-TIDE'] && !s.gflags['IN-BOAT']) { out.tell('You would drown.'); return; }
  }
  const throughWindowToKitchen = ex.ifDoor === 'KITCHEN-WINDOW' && ex.to === 'KITCHEN';
  enterRoom(ctx, ex.to!, dir);
  if (throughWindowToKitchen) out.emit({ type: 'panel', key: 'events/window-entry' });
}

/**
 * GOTO for anyone but the player. ZIL points HERE at the actor for the rest of
 * the turn and lets the ordinary code move it; the only thing the player sees
 * is the actor going, so that is all this does.
 */
function walkActor(ctx: Ctx, dir: string): void {
  const { s, out } = ctx;
  const actor = ctx.winner;
  const from = s.locs[actor];
  const ex = from ? roomDef(from)?.exits[dir] : undefined;
  let dest = ex?.to ?? null;
  if (ex?.per) dest = specialExit(ctx, ex.per, dir);
  if (ex?.ifFlag && !s.gflags[ex.ifFlag]) dest = null;
  if (ex?.ifDoor && !fset$(s, ex.ifDoor, 'OPENBIT')) dest = null;
  if (!dest) { if (ex?.msg) out.tell(ex.msg.replace(/\n/g, ' ')); else out.tell("You can't go that way."); return; }
  moveObj(s, actor, dest);
  if (s.here === from) out.tell(`The ${objDef(actor)?.desc ?? 'creature'} leaves the room.`);
  void dest;
}

/** GOTO's per-game vehicle-stop message (gverbs.zil:2075). */
function vehicleStopMessage(vehicle: string): string | null {
  switch (gameNumber()) {
    case 1: return `The ${objDef(vehicle)?.desc ?? 'boat'} comes to a rest on the shore.`;
    case 2: return vehicle === 'BALLOON'
      ? 'The balloon lands.'
      : `The ${objDef(vehicle)?.desc ?? 'vehicle'} comes to a stop.`;
    default: return `The ${objDef(vehicle)?.desc ?? 'vehicle'} comes to a stop.`;
  }
}

/** The room's M-END phase, run once per turn after the command (gmain.zil:154). */
export function roomEndAction(ctx: Ctx, room: string): void {
  // M-END runs on whatever the player is standing in — the room, or the
  // vehicle when riding one (gmain.zil:154).
  const riding = playerVehicle(ctx.s);
  if (riding && activeGame().specials?.vehicleEnd?.(ctx, riding)) return;
  roomAction(ctx, room, 'end');
}

export function enterRoom(ctx: Ctx, room: string, dir?: string): void {
  const { s, out } = ctx;
  // A munged room is gone: GOTO prints what replaced it rather than moving you
  // (gverbs.zil GOTO, RMUNGBIT arm).
  const rubble = roomMunged(s, room);
  if (rubble) { out.tell(rubble); return; }

  // GOTO's land/vehicle gate. You cannot walk into thin air, and a vehicle can
  // only go where its VTYPE says — which is what keeps the balloon in the
  // volcano's shaft and you out of it.
  const vehicle = playerVehicle(s);
  const av = vehicle ? vehicleType(vehicle) : null;
  const noGo = (): void => {
    out.tell(av ? `You can't go there in a ${objDef(vehicle!).desc}.` : "You can't go there without a vehicle.");
  };
  const landing = roomFlag(s, room, 'RLANDBIT');
  if (!landing && (!av || !roomFlag(s, room, av))) { noGo(); return; }
  // ...and a vehicle cannot be driven off its own element onto dry land: the
  // balloon may sit on a volcano ledge, but not go down a corridor.
  if (landing && av && av !== 'RLANDBIT'
      && roomFlag(s, s.here, 'RLANDBIT') && !roomFlag(s, room, av)) {
    noGo();
    return;
  }
  const wasLit = roomLit(s);
  const fromRoom = s.here;
  s.here = room;
  // grue check when stepping from dark to dark
  if (!wasLit && !roomLit(s)) {
    s.grueTurns += 1;
    if (grueRepelled(s)) {
      out.tell('There are sinister gurgling noises in the darkness all around you!');
    } else if (s.grueTurns >= 2 && ctx.rng() < 0.5) {
      out.emit({ type: 'panel', key: 'events/grue-death' });
      out.emit({ type: 'shake' });
      jigsUp(ctx, 'Oh, no! You have walked into the slavering fangs of a lurking grue!', {});
      return;
    }
  } else {
    s.grueTurns = roomLit(s) ? 0 : s.grueTurns;
  }
  if (s.gflags['IN-BOAT'] && !['RIVER-1', 'RIVER-2', 'RIVER-3', 'RIVER-4', 'RIVER-5', 'RESERVOIR', 'IN-STREAM'].includes(room)) {
    // landing: step out of the boat automatically
    s.gflags['IN-BOAT'] = false;
    moveObj(s, 'INFLATED-BOAT', room);
    out.tell('The magic boat comes to a rest on the shore.');
    ctx.disable('I-RIVER');
  }
  // GOTO moves the vehicle rather than the player when there is one.
  if (vehicle && vehicle !== 'INFLATED-BOAT') moveObj(s, vehicle, room);
  if (roomAction(ctx, room, 'enter', dir)) return;
  if (s.dead) return;
  // scoring for room entry
  const rd = roomDef(room);
  if (rd.value && !s.scoredRooms[room]) {
    s.scoredRooms[room] = true;
    s.counters.score += rd.value;
    out.emit({ type: 'score', score: s.counters.score, moves: s.counters.moves });
  }
  out.emit({ type: 'room', room, dir });
  s.justArrived = true; // give the player one beat to see the room before combat can steal the panel
  if (!roomLit(s)) {
    out.emit({ type: 'panel', key: 'events/grue-warning' });
    out.emit({ type: 'sfx', name: 'grue-growl' });
    out.tell(grueRepelled(s)
      ? 'It is pitch black.'
      : 'It is pitch black. You are likely to be eaten by a grue.');
    s.touched[room] = true;
    return;
  }
  describeRoom(ctx.s, out, false);
  s.touched[room] = true;
}

// ----------------------------------------------------------------------------
export function perform(ctx: Ctx): void {
  // The runtime stand-in for ZIL's `,ZORK-NUMBER`; the shared verb library
  // branches on it in ~40 routines (docs/trilogy-expansion-brief.md §2).
  const z = gameNumber();
  const { s, out, verb } = ctx;
  const d = ctx.dobj;

  // darkness gates most object interaction
  const DARK_OK = new Set(['walk', 'look', 'inventory', 'take', 'drop', 'lamp-on', 'light', 'wait', 'again',
    'score', 'diagnose', 'save', 'restore', 'restart', 'quit', 'verbose', 'brief', 'superbrief', 'version', 'help', 'pray', 'echo', 'shout', 'curse']);
  if (!roomLit(s) && !DARK_OK.has(verb)) {
    out.tell('It\'s too dark to see!');
    return;
  }

  // An order runs the actor's own ACTION first (gmain.zil:211): the robot
  // answers most of what you tell it itself, and lets the rest through.
  if (ctx.winner !== PLAYER && objAction(ctx, ctx.winner)) return;

  // The M-BEG arm of whatever the player is standing in — the room, or the
  // vehicle when riding one (gmain.zil:212). WALK's is handled in goTo, which
  // runs earlier and can redirect the move.
  if (activeGame().specials?.beforeAction?.(ctx)) return;

  // PRE-BURN (gverbs.zil:243) is a verb preaction, and preactions run before
  // the object's own ACTION — so burning something with nothing to light it
  // with never reaches its handler. Zork II's brick depends on that.
  if (verb === 'burn' && !hasFlameCarried(ctx)) { out.tell('You should light a match first.'); return; }

  // object-special dispatch (indirect first, then direct), like ZIL
  if (ctx.iobj && objAction(ctx, ctx.iobj) === true && (verb !== 'put' || z !== 1)) { /* handled */ return; }
  if (d && objAction(ctx, d)) return;

  switch (verb) {
    case 'walk': return; // handled earlier via goTo
    case 'look': describeRoom(s, out, true); return;
    case 'examine': {
      if (!d) { out.tell('Examine what?'); return; }
      if (ITEM_ART[d]) out.emit({ type: 'panel', key: `items/${ITEM_ART[d]}` });
      const od = objDef(d);
      if (od?.text) { out.tell(od.text.replace(/\n/g, ' ')); return; }
      if (fset$(s, d, 'CONTBIT') || fset$(s, d, 'DOORBIT')) {
        if (fset$(s, d, 'DOORBIT')) { out.tell(`The ${od.desc} is ${fset$(s, d, 'OPENBIT') ? 'open' : 'closed'}.`); return; }
        const listing = containerListing(s, d, 0);
        if (fset$(s, d, 'OPENBIT') || fset$(s, d, 'TRANSBIT')) {
          out.tell(listing ?? `The ${od.desc} is empty.`);
        } else out.tell(`The ${od.desc} is closed.`);
        return;
      }
      out.tell(`There's nothing special about the ${od?.desc ?? 'that'}.`);
      return;
    }
    case 'read': {
      if (!d) { out.tell('Read what?'); return; }
      const od = objDef(d);
      if (!fset$(s, d, 'READBIT') && !od?.text) { out.tell(`How does one read a ${od?.desc ?? 'thing'}?`); return; }
      out.tell(od.text ? od.text.replace(/\\n/g, '\n') : `There's nothing written on it.`);
      return;
    }
    case 'look-in': {
      // gverbs.zil:880 — Zork III answers for surfaces rather than falling
      // through to the container wording.
      if (z === 3 && d && fset$(s, d, 'SURFACEBIT') && contents(s, d).length === 0) {
        out.tell(`There is nothing on the ${objDef(d).desc}.`);
        return;
      }
      if (!d) return;
      const listing = containerListing(s, d, 0);
      if (fset$(s, d, 'OPENBIT') || fset$(s, d, 'TRANSBIT')) out.tell(listing ?? `The ${objDef(d).desc} is empty.`);
      else out.tell(`The ${objDef(d).desc} is closed.`);
      return;
    }
    case 'look-under':
    case 'look-behind':
      out.tell('There is nothing but dust there.');
      return;
    case 'take': return doTake(ctx);
    case 'drop': return doDrop(ctx);
    case 'put': return doPut(ctx);
    case 'open': return doOpen(ctx);
    case 'close': return doClose(ctx);
    case 'inventory': listInventory(s, out); return;
    // 'wait' is handled entirely in Game.execute() (ports V-WAIT's OPTIONAL NUM,
    // looping CLOCKER up to N times) — never reaches here.
    // gverbs.zil:831 — jumping down from the tree is Zork I's only special case.
    case 'jump':
      if (z === 1 && s.here === 'UP-A-TREE') {
        out.tell('In a feat of unaccustomed daring, you manage to land on your feet without killing yourself.');
        goTo(ctx, 'DOWN');
        return;
      }
      out.tell(pickOne(ctx, ['Very good. Now you can go to the second grade.', 'Are you enjoying yourself?', 'Wheeeeeeeeee!!!!!', 'Do you expect me to applaud?']));
      return;
    case 'pray':
      // gverbs.zil:1047 — only Zork I teleports out of the temple.
      if (z === 1 && s.here === 'SOUTH-TEMPLE') {
        out.tell('From the distance the sound of a lone trumpet is heard. The room becomes very bright and you feel disembodied. In a moment, the brightness fades and you find yourself rising as if from a long sleep, deep in the woods. In the distance you can faintly hear a songbird and the sounds of the forest.');
        out.emit({ type: 'sfx', name: 'magic-shimmer' });
        ctx.moveTo('FOREST-1', true);
        out.emit({ type: 'panel', key: 'events/prayer-teleport' });
        return;
      }
      out.tell('If you pray enough, your prayers may be answered.');
      return;
    case 'xyzzy':
    case 'plugh':
      out.tell('A hollow voice says "Fool."');
      out.emit({ type: 'sfx', name: 'hollow-voice' });
      out.emit({ type: 'panel', key: 'events/xyzzy' });
      return;
    case 'zork': out.tell('At your service!'); return;
    // gverbs.zil:1611 — WISH only means anything in Zork II (the well).
    case 'wish':
      if (z === 2) { ctx.perform('make', 'WISH'); return; }
      out.tell('With luck, your wish will come true.');
      return;
    // gverbs.zil:737 — INCANT is the Zork II wand's firing mechanism.
    case 'incant':
      if (z !== 2) { out.tell('The incantation echoes back faintly, but nothing else happens.'); return; }
      spells.vIncant(ctx);
      return;
    // V-ENCHANT / V-DISENCHANT (gverbs.zil). Only Zork II has a wand; the other
    // two games answer both with the same shrug.
    case 'enchant':
      if (z !== 2) { out.tell('Nothing happens.'); return; }
      spells.vEnchant(ctx);
      return;
    case 'disenchant':
      if (z !== 2) { out.tell('Nothing happens.'); return; }
      spells.vDisenchant(ctx);
      return;
    // gverbs.zil:1475 — TREASURE/TEMPLE teleport between the temple and the
    // thief's lair, in Zork I only.
    case 'treasure':
    case 'temple':
      if (z === 1 && s.here === 'NORTH-TEMPLE') { ctx.moveTo('TREASURE-ROOM', true); return; }
      if (z === 1 && s.here === 'TREASURE-ROOM') { ctx.moveTo('NORTH-TEMPLE', true); return; }
      out.tell('Nothing happens.');
      return;
    case 'echo':
      // gverbs.zil:528 — the Loud Room gag is Zork I's; II and III just echo.
      if (z === 1 && s.here === 'LOUD-ROOM' && !s.gflags['ECHO-FLAG']) {
        s.gflags['ECHO-FLAG'] = true;
        fclear(s, 'BAR', 'SACREDBIT');
        out.tell('The acoustics of the room change subtly.');
        out.emit({ type: 'sfx', name: 'echo' });
        out.emit({ type: 'panel', key: 'events/echo' });
        return;
      }
      out.tell('echo echo ...');
      return;
    case 'odysseus':
      // gverbs.zil:946 — Zork I only; the other two always brush it off.
      if (z === 1 && s.here === 'CYCLOPS-ROOM' && !s.gflags['MAGIC-FLAG']) {
        s.gflags['MAGIC-FLAG'] = true;
        s.gflags['CYCLOPS-FLAG'] = true; // the stairs are no longer blocked
        removeObj(s, 'CYCLOPS');
        out.tell('The cyclops, hearing the name of his father\'s deadly nemesis, flees the room by knocking down the wall on the east of the room.');
        out.emit({ type: 'panel', key: 'events/cyclops-odysseus' });
        out.emit({ type: 'sfx', name: 'explosion' });
        out.emit({ type: 'shake' });
        return;
      }
      out.tell('Wasn\'t he a sailor?');
      return;
    case 'hello':
      if (d && fset$(s, d, 'ACTORBIT')) {
        if (d === 'THIEF' && s.gflags['THIEF-UNCONSCIOUS']) {
          out.tell('The thief, being temporarily incapacitated, is unable to acknowledge your greeting with his usual graciousness.');
          return;
        }
        out.tell(`${cap(theName(d))} bows his head to you in greeting.`);
        return;
      }
      out.tell(pickOne(ctx, ['Hello.', 'Good day.', 'Nice weather we\'ve been having lately.', 'Goodbye.']));
      return;
    case 'attack': {
      if (!d) { out.tell('Attack what?'); return; }
      // gverbs.zil:190 — bare-handed attacks land a blow in Zork I; the other
      // two simply refuse.
      if (z !== 1 && fset$(s, d, 'ACTORBIT') && !ctx.iobj) { out.tell("You can't."); return; }
      out.tell(`I've known strange people, but fighting ${aName(d).replace(/^an? /, 'a ')}?`);
      return;
    }
    case 'throw': {
      if (!d) return;
      if (!inPlayer(s, d)) { out.tell(`You don't have ${theName(d)}.`); return; }
      moveObj(s, d, s.here);
      out.tell('Thrown.');
      return;
    }
    case 'give': {
      if (!d || !ctx.iobj) { out.tell('Give what to whom?'); return; }
      out.tell(`You can't give a ${objDef(d)?.desc ?? 'that'} to a ${objDef(ctx.iobj)?.desc ?? 'that'}!`);
      return;
    }
    case 'push':
      if (!d) return;
      out.tell(`Pushing the ${objDef(d)?.desc ?? 'that'}${pickOne(ctx, HO_HUM)}`);
      return;
    case 'move':
    case 'pull':
      if (!d) return;
      out.tell(fset$(s, d, 'TAKEBIT')
        ? `Moving the ${objDef(d)?.desc ?? 'that'} reveals nothing.`
        : `You can't move the ${objDef(d)?.desc ?? 'that'}.`);
      return;
    case 'climb':
    case 'climb-down': {
      // gverbs.zil:282/292/324 — V-CLIMB-UP's "is there a tree here" test is
      // Zork I's; Zork III instead sends CLIMB ROPE downward.
      if (z === 3 && (d === 'ROPE' || d === 'GLOBAL-ROPE')) { goTo(ctx, 'DOWN'); return; }
      if (z === 1) {
        if (d === 'TREE' && s.here === 'PATH') { enterRoom(ctx, 'UP-A-TREE'); return; }
        if (s.here === 'UP-A-TREE') { enterRoom(ctx, 'PATH'); return; }
      }
      if (d && fset$(s, d, 'CLIMBBIT')) { goTo(ctx, verb === 'climb' ? 'UP' : 'DOWN'); return; }
      if (z === 3) { goTo(ctx, verb === 'climb' ? 'UP' : 'DOWN'); return; }
      out.tell('You can\'t climb that.');
      return;
    }
    case 'enter': {
      // V-BOARD (gverbs.zil): anything ridable is boarded rather than walked into.
      if (d && fset$(s, d, 'VEHBIT')) {
        if (playerVehicle(s) === d) { out.tell("You're already in that!"); return; }
        out.tell(`You are now in the ${objDef(d).desc}.`);
        moveObj(s, PLAYER, d);
        return;
      }
      if (d === 'WHITE-HOUSE') {
        if (['WEST-OF-HOUSE', 'NORTH-OF-HOUSE', 'SOUTH-OF-HOUSE'].includes(s.here)) { out.tell('The door is boarded and you can\'t remove the boards.'); return; }
        if (s.here === 'EAST-OF-HOUSE') { ctx.perform('enter', 'KITCHEN-WINDOW'); return; }
      }
      goTo(ctx, 'IN');
      return;
    }
    // V-DISEMBARK (gverbs.zil): getting out is only possible on solid ground.
    case 'exit': {
      const riding = playerVehicle(s);
      if (riding && (!d || d === riding)) {
        if (!roomFlag(s, s.here, 'RLANDBIT')) {
          out.tell('You realize that getting out here would be fatal.');
          return;
        }
        out.tell('You are on your own feet again.');
        if (riding === 'INFLATED-BOAT') s.gflags['IN-BOAT'] = false;
        else moveObj(s, PLAYER, null);
        return;
      }
      goTo(ctx, 'OUT');
      return;
    }
    case 'cross': {
      if (s.here === 'ARAGAIN-FALLS' || s.here === 'END-OF-RAINBOW') {
        if (!s.gflags['RAINBOW-FLAG']) { out.tell('You can walk on water vapor, can you?'); return; }
        goTo(ctx, s.here === 'ARAGAIN-FALLS' ? 'WEST' : 'EAST');
        return;
      }
      if (s.here === 'ON-RAINBOW') { goTo(ctx, 'WEST'); return; }
      out.tell('You can\'t cross that!');
      return;
    }
    case 'launch': {
      if (s.gflags['IN-BOAT']) {
        const sub = { ...ctx, dobj: 'INFLATED-BOAT' };
        if (objAction(sub as typeof ctx, 'INFLATED-BOAT')) return;
      }
      out.tell(s.gflags['IN-BOAT'] ? "You can't launch it here." : "You're not in the boat!");
      return;
    }
    case 'land': goTo(ctx, 'LAND'); return;
    case 'eat':
      if (!d) return;
      if (fset$(s, d, 'FOODBIT')) { removeObj(s, d); out.tell('Thank you very much. It really hit the spot.'); return; }
      out.tell(`I don't think that the ${objDef(d)?.desc ?? 'thing'} would agree with you.`);
      return;
    case 'drink':
      out.tell('You can\'t drink that!');
      return;
    case 'smell':
      if (s.here === 'GAS-ROOM' || s.here === 'SMELLY-ROOM') { out.tell('It smells like coal gas in here.'); return; }
      out.tell(`It smells like a ${objDef(d ?? 'GRUE')?.desc ?? 'grue'}.`);
      return;
    case 'listen':
      out.tell(s.here.startsWith('RIVER') ? 'The river rushes by.' : 'You hear nothing unusual.');
      return;
    case 'count':
      if (d === 'LEAVES') { out.tell('There are 69,105 leaves here.'); return; }
      out.tell('You have lost your mind.');
      return;
    case 'search': out.tell('You find nothing unusual.'); return;
    case 'kiss': out.tell('I\'d sooner kiss a pig.'); return;
    // gverbs.zil:158 — only Zork I has sleeping actors to wake.
    case 'alarm':
      if (z === 1 && d && (objDef(d)?.strength ?? 0) < 0) {
        out.tell(`The ${objDef(d).desc} is rudely awakened.`);
        return;
      }
      out.tell("He's wide awake, or haven't you noticed...");
      return;
    case 'burn': {
      if (!d) return;
      // gverbs.zil:252 — in Zork II, burning something in the balloon's
      // receptacle fires the burner instead of destroying the object.
      if (z === 2 && locOf(s, d) === 'RECEPTACLE' && runGameHook(ctx, 'balloon-burn')) return;
      if (fset$(s, d, 'BURNBIT')) {
        removeObj(s, d);
        out.tell(`The ${objDef(d).desc} catches fire and is consumed.`);
        return;
      }
      out.tell(`You can't burn ${theName(d)}.`);
      return;
    }
    // V-PLAY / V-SPRAY (gverbs.zil): only one object in Zork II answers each.
    case 'play':
      out.tell(d ? `Playing with a ${objDef(d)?.desc ?? 'thing'}${pickOne(ctx, HO_HUM)}` : 'Play what?');
      return;
    case 'spray':
      out.tell("You can't spray that.");
      return;
    // V-MELT (gverbs.zil) — only Zork II's glacier has anything to say to it.
    case 'melt':
      out.tell(`It's not clear that a ${objDef(d ?? '')?.desc ?? 'thing'} can be melted.`);
      return;
    // V-ANSWER (gverbs.zil): a room's M-BEG arm may be listening; nothing else is.
    case 'answer':
      out.tell('Nobody seems to be awaiting your answer.');
      return;
    case 'tell':
      out.tell("You can't talk to that!");
      return;
    case 'cut':
      out.tell(pickOne(ctx, YUKS));
      return;
    case 'break':
      if (!d) return;
      if (fset$(s, d, 'ACTORBIT')) { out.tell('Nice try.'); return; }
      // gverbs.zil:924 — Zork III lets the beam of light through PRE-MUNG so
      // its own action routine can answer.
      if (z === 3 && d === 'BEAM' && objAction(ctx, 'BEAM')) return;
      out.tell(ctx.iobj
        ? `Trying to destroy the ${objDef(d)?.desc ?? 'that'} with a ${objDef(ctx.iobj)?.desc ?? 'that'} is futile.`
        : `Trying to destroy the ${objDef(d)?.desc ?? 'that'} with your bare hands is futile.`);
      return;
    // V-SHAKE (gverbs.zil:1213). Its two per-game branches are where shaken
    // contents land, and what counts as "over water".
    case 'shake': {
      if (!d) { out.tell('Shaken.'); return; }
      if (fset$(s, d, 'ACTORBIT')) { out.tell('This seems to have no effect.'); return; }
      if (!fset$(s, d, 'TAKEBIT')) { out.tell("You can't take it; thus, you can't shake it!"); return; }
      if (!fset$(s, d, 'CONTBIT')) { out.tell('Shaken.'); return; }
      const inside = contents(s, d);
      if (!fset$(s, d, 'OPENBIT')) {
        out.tell(inside.length
          ? `It sounds like there is something inside the ${objDef(d).desc}.`
          : `The ${objDef(d).desc} sounds empty.`);
        return;
      }
      if (!inside.length) { out.tell('Shaken.'); return; }
      for (const item of inside) { fset(s, item, 'TOUCHBIT'); moveObj(s, item, shakeDest(ctx, item)); }
      const overWater = z === 3
        ? roomDef(s.here).flags.includes('NONLANDBIT')
        : !roomDef(s.here).flags.includes('RLANDBIT');
      out.tell(`The contents of the ${objDef(d).desc} spill ${overWater ? 'out and disappears' : 'to the ground'}.`);
      return;
    }
    case 'squeeze': out.tell('How singularly useless.'); return;
    case 'wear': out.tell(d ? `You can't wear the ${objDef(d)?.desc ?? 'that'}.` : 'Wear what?'); return;
    case 'tie': out.tell(d ? `You can't tie the ${objDef(d)?.desc ?? 'that'} to that.` : 'Tie what?'); return;
    case 'untie': out.tell('This cannot be tied, so it cannot be untied!'); return;
    case 'wave': out.tell(`Waving the ${objDef(d ?? '')?.desc ?? 'thing'}${pickOne(ctx, HO_HUM)}`); return;
    case 'wind': out.tell('You cannot wind that up.'); return;
    case 'ring': out.tell('How, exactly, can you ring that?'); return;
    // gverbs.zil:408 — only Zork I has a shovel to be told off for.
    case 'dig':
      if (z === 1 && ctx.iobj === 'SHOVEL') { out.tell("There's no reason to be digging here."); return; }
      out.tell(d === 'SAND' ? 'The ground is too hard for digging here.' : 'Digging here is quite pointless.');
      return;
    case 'touch': out.tell('Fiddling with that isn\'t helpful.'); return;
    case 'fill': out.tell("There's nothing to fill it with."); return;
    // gverbs.zil:1038 — the Zork I gunk is poured by putting it on things.
    case 'pour':
      if (z === 1 && d === 'PUTTY' && ctx.iobj) { ctx.perform('put', 'PUTTY', ctx.iobj); return; }
      out.tell("You can't pour that.");
      return;
    case 'lock': out.tell("It doesn't seem to work."); return;
    case 'unlock': out.tell("It doesn't seem to work."); return;
    case 'inflate': out.tell('How can you inflate that?'); return;
    case 'deflate': out.tell('Come on, now!'); return;
    case 'lower':
    case 'raise':
      out.tell(`Playing in this way with the ${objDef(d ?? '')?.desc ?? 'thing'} has no effect.`);
      return;
    // V-LAMP-ON / V-LAMP-OFF (gverbs.zil). Zork I's lamp does its own switching
    // inside LANTERN-FCN; Zork II's LANTERN returns false and leaves it to these.
    case 'lamp-on':
    case 'light': {
      if (!d) { out.tell('Turn on what?'); return; }
      if (fset$(s, d, 'LIGHTBIT')) {
        if (fset$(s, d, 'ONBIT')) { out.tell('It is already on.'); return; }
        const wasDark = !roomLit(s);
        fset(s, d, 'ONBIT');
        out.tell(`The ${objDef(d).desc} is now on.`);
        out.emit({ type: 'sfx', name: 'lamp-click' });
        if (wasDark && roomLit(s)) describeRoom(s, out, true);
        return;
      }
      if (fset$(s, d, 'BURNBIT')) { out.tell(`If you wish to burn the ${objDef(d).desc}, you should say so.`); return; }
      out.tell("You can't turn that on.");
      return;
    }
    case 'lamp-off':
    case 'extinguish': {
      if (!d) { out.tell('Turn off what?'); return; }
      if (!fset$(s, d, 'LIGHTBIT')) { out.tell("You can't turn that off."); return; }
      if (!fset$(s, d, 'ONBIT')) { out.tell('It is already off.'); return; }
      fclear(s, d, 'ONBIT');
      out.tell(`The ${objDef(d).desc} is now off.`);
      out.emit({ type: 'sfx', name: 'lamp-click' });
      if (!roomLit(s)) out.tell('It is now pitch black.');
      return;
    }
    // gverbs.zil:1489/1496 — Zork III wants "turn the dial TO something", and
    // Zork I exempts the black book from the bare-hands complaint.
    case 'turn':
      if (z === 3 && !ctx.iobj && (d === 'DIAL' || d === 'TM-DIAL' || d === 'T-BAR')) {
        out.tell(`You should turn the ${objDef(d).desc} to something.`);
        return;
      }
      if (!ctx.iobj && !(z === 1 && d === 'BOOK')) {
        out.tell("Your bare hands don't appear to be enough.");
        return;
      }
      out.tell("You can't turn that!");
      return;
    case 'knock': out.tell(d === 'FRONT-DOOR' || d === 'WHITE-HOUSE' ? 'Nobody\'s home.' : `Why knock on a ${objDef(d ?? '')?.desc ?? 'thing'}?`); return;
    // gverbs.zil:1337 — SWIMYUKS is defined only for games 1 and 2; Zork III
    // answers for its own ocean instead.
    case 'swim':
      if (z === 3) {
        out.tell(s.here === 'FLATHEAD-OCEAN'
          ? "Between the rocks and waves, you wouldn't last a minute!"
          : 'Swimming is not usually permitted in the dungeon.');
        return;
      }
      out.tell(pickOne(ctx, ["You can't swim in the dungeon.", 'Swimming isn\'t usually allowed in the dungeon.']));
      return;
    case 'sleep': out.tell('There\'s nothing to sleep on, and besides, adventurers don\'t sleep.'); return;
    case 'curse': out.tell('Such language in a high-class establishment like this!'); return;
    case 'shout': out.tell('Yaaaaarrrrggghhh!'); return;
    case 'yes': out.tell('You sound rather positive.'); return;
    case 'no': out.tell('You sound rather negative.'); return;
    case 'follow': out.tell('You\'re nuts!'); return;
    // gverbs.zil:1168 — SAY routes to INCANT in Zork II once the player has a
    // wand, and recognizes FROTZ OZMOO at Zork III's Great Door.
    case 'say':
      if (z === 2 && (spells.spellUsed(s) || spells.wandOn(s))) { ctx.perform('incant'); return; }
      out.tell('Talking to yourself is a sign of impending mental collapse.');
      return;
    default:
      out.tell(pickOne(ctx, YUKS));
  }
}

function hasFlameCarried(ctx: Ctx): boolean {
  return inventory(ctx.s).some((o) => fset$(ctx.s, o, 'FLAMEBIT') && fset$(ctx.s, o, 'ONBIT'));
}

// ---------------- take/drop/put/open/close ----------------
// ITAKE (gverbs.zil:1888). Three per-game arms: Zork I refuses while the
// player is dead, Zork II refuses a floated or frozen object and lets the Filch
// spell snatch what you touch, and Zork III is the one game where taking a
// treasure scores nothing (SCORE-OBJ is compiled only for games 1 and 2).
function doTake(ctx: Ctx): void {
  const { s, out } = ctx;
  const z = gameNumber();
  const d = ctx.dobj!;
  if (!d) { out.tell('Take what?'); return; }
  if (z === 1 && s.dead) { out.tell('Your hand passes through its object.'); return; }
  if (s.locs[d] === PLAYER) { out.tell('You already have that!'); return; }
  // nested in something you carry: lift it out
  const od = objDef(d);
  if (!od) { out.tell('You can\'t take that.'); return; }
  if (fset$(s, d, 'SACREDBIT') && s.here === 'LOUD-ROOM' && !s.gflags['ECHO-FLAG'] && d === 'BAR') {
    echoRoomFail(ctx); return;
  }
  if (!fset$(s, d, 'TAKEBIT') && !fset$(s, d, 'TRYTAKEBIT')) {
    out.tell(pickOne(ctx, ['What a concept!', 'You can\'t be serious.', 'An interesting idea...']));
    return;
  }
  if (z === 2) {
    const blocked = spells.takeBlockedBy(s, d);
    if (blocked) { out.tell(blocked); return; }
  }
  if (!reachable(s, d)) { out.tell("You can't reach something that's inside a closed container."); return; }
  if (loadWeight(s) + objWeight(s, d) > 100) {
    out.tell('Your load is too heavy' + (loadWeight(s) > 85 ? '.' : ', especially in light of your condition.'));
    return;
  }
  moveObj(s, d, PLAYER);
  s.fdescGone[d] = true;
  s.itRef = d;
  // scoring on first take — SCORE-OBJ exists only in games 1 and 2.
  if (z !== 3 && (od.value ?? 0) > 0 && !s.scoredTakes[d]) {
    s.scoredTakes[d] = true;
    s.counters.score += od.value!;
    out.emit({ type: 'score', score: s.counters.score, moves: s.counters.moves });
    out.emit({ type: 'sfx', name: 'treasure-chime' });
    // the store shows the treasure's own item art as a transient fly-in
    // overlay (falling back to the generic gleam panel if it has no art)
    out.emit({ type: 'treasure', obj: d });
  } else {
    out.emit({ type: 'sfx', name: 'take' });
  }
  out.tell('Taken.');
}

function echoRoomFail(ctx: Ctx): void {
  ctx.out.tell('The bar vibrates greatly when you touch it, and the resultant echoing is deafening... bar ... bar ...');
}

function doDrop(ctx: Ctx): void {
  const { s, out } = ctx;
  const d = ctx.dobj!;
  if (!inPlayer(s, d)) { out.tell(`You don't have ${theName(d)}.`); return; }
  moveObj(s, d, s.here);
  out.tell('Dropped.');
  out.emit({ type: 'sfx', name: 'drop' });
}

function doPut(ctx: Ctx): void {
  const { s, out } = ctx;
  const d = ctx.dobj!;
  const i = ctx.iobj;
  if (!i) { out.tell(`Where do you want to put ${theName(d)}?`); return; }
  if (!inPlayer(s, d)) { out.tell(`You don't have ${theName(d)}.`); return; }
  // V-PUT's own test (gverbs.zil): anything open, openable or ridable will do —
  // Zork II's brick and the safe's chipped slot are open but not containers.
  if (!fset$(s, i, 'CONTBIT') && !fset$(s, i, 'SURFACEBIT') && !fset$(s, i, 'OPENBIT') && !fset$(s, i, 'VEHBIT')) {
    out.tell("You can't do that."); return;
  }
  if (!fset$(s, i, 'OPENBIT') && !fset$(s, i, 'SURFACEBIT')) { out.tell(`The ${objDef(i).desc} isn't open.`); return; }
  // ZIL's <GETP obj P?CAPACITY> is 0 for anything that never declared one, which
  // is what stops you filling the barrow door with swords.
  const cap = objDef(i).capacity ?? 0;
  const used = contents(s, i).reduce((sum, o) => sum + objWeight(s, o), 0);
  if (used + objWeight(s, d) > cap) { out.tell(`There's no room.`); return; }
  moveObj(s, d, i);
  out.tell('Done.');
  // trophy case scoring (OTVAL-FROB counts nested contents too)
  if (i === 'TROPHY-CASE') {
    const scoreTree = (obj: string): number => {
      let pts = 0;
      const od2 = objDef(obj);
      if ((od2?.tvalue ?? 0) > 0 && !s.scoredCase[obj]) {
        s.scoredCase[obj] = true;
        pts += od2.tvalue!;
      }
      for (const c of contents(s, obj)) pts += scoreTree(c);
      return pts;
    };
    const gained = scoreTree(d);
    if (gained > 0) {
      s.counters.score += gained;
      out.emit({ type: 'score', score: s.counters.score, moves: s.counters.moves });
      out.emit({ type: 'sfx', name: 'case-fanfare' });
      out.emit({ type: 'panel', key: 'events/case-deposit' });
    }
    checkEndgame(ctx);
  }
}

// SCORE-UPD's Zork I arm (gverbs.zil:1854) reveals the map at a *full* score,
// not merely at a full trophy case: the 350 also needs the four scored rooms
// and the Drafty Room light bonus.
export function checkEndgame(ctx: Ctx): void {
  const { s, out } = ctx;
  if (gameNumber() !== 1) return;
  if (s.gflags['MAP-GIVEN']) return;
  if (s.counters.score < activeGame().scoring.max) return;
  const inCaseTree = (id: string): boolean => {
    let p = s.locs[id];
    while (p) { if (p === 'TROPHY-CASE') return true; p = s.locs[p] ?? null; }
    return false;
  };
  const ALT: Record<string, string> = { EGG: 'BROKEN-EGG', CANARY: 'BROKEN-CANARY' };
  const need = Object.entries(DATA.objects)
    .filter(([id, o]) => (o.tvalue ?? 0) > 0 && !['BROKEN-EGG', 'BROKEN-CANARY'].includes(id))
    .map(([id]) => id);
  const inCase = need.every((id) => inCaseTree(id) || (ALT[id] && inCaseTree(ALT[id])));
  if (inCase) {
    s.gflags['MAP-GIVEN'] = true;
    s.gflags['WON-FLAG'] = true;
    moveObj(s, 'MAP', 'TROPHY-CASE');
    fclear(s, 'MAP', 'INVISIBLE');
    out.tell('An almost inaudible voice whispers in your ear, "Look to your treasures for the final secret."');
    out.emit({ type: 'panel', key: 'events/map-appears' });
    out.emit({ type: 'sfx', name: 'magic-shimmer' });
  }
}

function doOpen(ctx: Ctx): void {
  const { s, out } = ctx;
  const d = ctx.dobj!;
  if (!d) { out.tell('Open what?'); return; }
  if (!fset$(s, d, 'CONTBIT') && !fset$(s, d, 'DOORBIT')) { out.tell(`You must tell me how to do that to a ${objDef(d)?.desc ?? 'thing'}.`); return; }
  if (fset$(s, d, 'OPENBIT')) { out.tell('It is already open.'); return; }
  if (fset$(s, d, 'LOCKEDBIT')) { out.tell('It seems to be locked.'); return; }
  fset(s, d, 'OPENBIT');
  const inner = contents(s, d).filter((o) => !fset$(s, o, 'INVISIBLE'));
  if (inner.length) {
    out.tell(`Opening the ${objDef(d).desc} reveals ${inner.map((o) => aName(o)).join(' and ')}.`);
  } else out.tell('Opened.');
}

function doClose(ctx: Ctx): void {
  const { s, out } = ctx;
  const d = ctx.dobj!;
  if (!fset$(s, d, 'CONTBIT') && !fset$(s, d, 'DOORBIT')) { out.tell(`You cannot close that.`); return; }
  if (!fset$(s, d, 'OPENBIT')) { out.tell('It is already closed.'); return; }
  fclear(s, d, 'OPENBIT');
  out.tell('Closed.');
}

/**
 * SHAKE-LOOP's per-game destination (gverbs.zil:1247). `null` means the item is
 * gone — ZIL moves it to PSEUDO-OBJECT, which is nowhere.
 */
function shakeDest(ctx: Ctx, item: string): string | null {
  const { s } = ctx;
  const onLand = roomDef(s.here).flags.includes('RLANDBIT');
  switch (gameNumber()) {
    case 1:
      if (s.here === 'UP-A-TREE') return 'PATH';
      return onLand ? s.here : null;
    case 2:
      if (item === 'WATER') return null;
      return onLand ? s.here : null;
    default:
      return s.here === 'ON-LAKE' ? 'IN-LAKE' : s.here;
  }
}

/**
 * A seam for the handful of shared-library branches whose Zork II / III arms
 * call a routine that lives in that game's own actions file (BALLOON-BURN,
 * SCOL-GO, RIPOFF, the door keeper). The active game registers a handler;
 * until it does, the branch falls through to the generic behaviour.
 */
export function runGameHook(ctx: Ctx, hook: string): boolean {
  const fn = activeGame().hooks?.[hook];
  return fn ? fn(ctx) : false;
}
