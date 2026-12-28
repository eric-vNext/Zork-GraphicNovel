// Zork I's hint plan. Topics are in the order a sensible first playthrough
// tackles them, but HINT sends the player to the nearest one that can be reached.
// tests/hints.test.ts checks every room and walks the directions it gives.
import { seen, taken, type HintBook, type HintTopic } from '../../engine/hints';
import { DATA, fset$, inPlayer, inventory, roomOf } from '../../engine/world';
import type { WorldState } from '../../engine/types';

const FOREST = ['PATH', 'FOREST-1', 'FOREST-2', 'FOREST-3', 'CLEARING', 'GRATING-CLEARING', 'UP-A-TREE', 'MOUNTAINS'];
/** Rooms with no way out except past the bat. */
const IN_MINE = ['BAT-ROOM', 'SHAFT-ROOM', 'SMELLY-ROOM', 'GAS-ROOM', 'MINE-1', 'MINE-2', 'MINE-3', 'MINE-4',
  'LADDER-TOP', 'LADDER-BOTTOM', 'DEAD-END-5', 'TIMBER-ROOM', 'LOWER-SHAFT', 'MACHINE-ROOM'];
const BELOW_SHAFT = ['LOWER-SHAFT', 'MACHINE-ROOM'];
const flag = (s: WorldState, f: string) => !!s.gflags[f];
const inBasketOrBelow = (s: WorldState, o: string) =>
  s.locs[o] === 'RAISED-BASKET' || BELOW_SHAFT.includes(roomOf(s, o) ?? '');
const damOpened = (s: WorldState) => flag(s, 'LOW-TIDE') || !!s.daemons['I-REMPTY']?.enabled;
const cased = (s: WorldState, o: string) => !!s.scoredCase[o];
const eggOpen = (s: WorldState) => fset$(s, 'EGG', 'OPENBIT');
const diamondMade = (s: WorldState) => !!s.locs['DIAMOND'] || taken(s, 'DIAMOND');

const TOPICS: HintTopic[] = [
  {
    id: 'house', title: 'Getting into the house', area: 'house',
    lead: 'You want to get inside the white house. The front door is boarded up, so look around the back.',
    rooms: ['EAST-OF-HOUSE'],
    done: (s) => seen(s, 'KITCHEN'),
    hints: [
      'Look closely at what is on this side of it.',
      'One window is slightly ajar.',
      'OPEN WINDOW, then go WEST.',
    ],
  },
  {
    id: 'lamp', title: 'Finding a light', area: 'house',
    lead: 'Most of this world is dark, and the dark is deadly. You need a light before you explore.',
    rooms: ['LIVING-ROOM'],
    done: (s) => s.locs['LAMP'] !== 'LIVING-ROOM' || seen(s, 'CELLAR'),
    hints: [
      'The previous owner left useful things in this room.',
      'You want the brass lantern, and the sword as well.',
      'TAKE LAMP and TAKE SWORD. TURN ON LAMP before entering anywhere dark, and TURN OFF LAMP in daylight: the battery runs down.',
    ],
  },
  {
    id: 'trapdoor', title: 'The way underground', area: 'house',
    lead: 'The treasures are underground, and there is a way down hidden in the Living Room.',
    rooms: ['LIVING-ROOM'],
    done: (s) => seen(s, 'CELLAR'),
    hints: [
      'There is more to the floor than its owner wanted visitors to notice.',
      'What might a large, heavy rug be covering?',
      'MOVE RUG, OPEN TRAP DOOR, TURN ON LAMP, then go DOWN. Take the sword.',
    ],
  },
  {
    id: 'troll', title: 'The troll', area: 'cellar',
    lead: 'North of the Cellar a troll blocks the way to the rest of the dungeon. You have to get past him.',
    rooms: ['TROLL-ROOM'],
    bring: () => ['SWORD'],
    needs: (s) => seen(s, 'CELLAR'),
    done: (s) => flag(s, 'TROLL-DEAD'),
    hints: [
      'He will not listen to reason, so you will have to fight.',
      'A proper weapon helps, and so does persistence. SAVE first.',
      'ATTACK TROLL WITH SWORD, and repeat until he falls. If you are badly wounded, retreat SOUTH and rest.',
    ],
  },
  {
    id: 'painting', title: 'The gallery', area: 'cellar',
    lead: 'There is an art gallery southeast of the Cellar, with one painting left in it.',
    rooms: ['GALLERY'],
    needs: (s) => seen(s, 'CELLAR'),
    done: (s) => taken(s, 'PAINTING'),
    hints: [
      'It is a treasure.',
      'TAKE PAINTING. The chimney in the Studio, to the north, leads back up to the kitchen if you carry no more than two things.',
    ],
  },
  {
    id: 'case', title: 'Putting treasure away', area: 'house',
    lead: 'Treasures score again when you display them, and the thief cannot reach them there.',
    rooms: ['LIVING-ROOM'],
    localOnly: true,
    ready: (s) => cargo(s).length > 0,
    done: (s) => cargo(s).length === 0,
    hints: [
      'There is a piece of furniture in this room made for exactly this.',
      'OPEN CASE, then PUT each treasure IN CASE.',
    ],
  },
  {
    id: 'tree', title: 'The bird\'s nest', area: 'forest',
    lead: 'Not every treasure is underground. One tree on the path north of the house can be climbed.',
    rooms: ['PATH', 'UP-A-TREE'],
    done: (s) => taken(s, 'EGG'),
    hints: [
      'Look for something in its branches.',
      'CLIMB TREE, then TAKE EGG. Do not try to force the egg open: someone else can do it for you later.',
    ],
  },
  {
    id: 'coins', title: 'The maze', area: 'maze',
    lead: 'West of the Troll Room is a maze. An unlucky adventurer died in it, with his valuables on him.',
    rooms: ['MAZE-5'],
    needs: (s) => flag(s, 'TROLL-DEAD'),
    done: (s) => taken(s, 'BAG-OF-COINS'),
    hints: [
      'He no longer needs his belongings, but he would like his bones left in peace.',
      'TAKE COINS and TAKE KEY. Do not touch the skeleton, or you will lose your treasures.',
    ],
  },
  {
    id: 'cyclops', title: 'The cyclops', area: 'maze',
    lead: 'On the far side of the maze a cyclops guards a staircase. Getting rid of him also opens a shortcut home.',
    rooms: ['CYCLOPS-ROOM'],
    needs: (s) => flag(s, 'TROLL-DEAD'),
    done: (s) => flag(s, 'MAGIC-FLAG') || flag(s, 'CYCLOPS-FLAG'),
    hints: [
      'You will not win by force. He is hungry, though, and he has a family history.',
      'Recall which Greek hero famously got the better of a cyclops, and say his name.',
      'Type ODYSSEUS. He will flee through the east wall, opening a passage to the Living Room.',
    ],
  },
  {
    id: 'thief', title: 'The thief', area: 'maze',
    lead: 'Up the stairs from the Cyclops Room is the thief\'s hideaway. Until he is dealt with he will keep stealing from you, and only he can open the jewelled egg.',
    rooms: ['TREASURE-ROOM'],
    bring: (s) => (eggOpen(s) ? ['KNIFE'] : ['KNIFE', 'EGG']),
    needs: (s) => flag(s, 'CYCLOPS-FLAG'),
    after: ['cyclops'],
    done: (s) => flag(s, 'THIEF-DEAD'),
    hints: [
      'He is good with a blade, but he can be distracted by something valuable. SAVE before you start.',
      'The nasty knife from the Attic works best against him. You fight better the higher your score, so you can always come back later.',
      'GIVE EGG TO THIEF, then ATTACK THIEF WITH KNIFE until he falls. The egg will be here afterwards, open.',
    ],
  },
  {
    id: 'lair', title: 'The thief\'s hoard', area: 'maze',
    lead: 'With the thief gone, everything he kept in his Treasure Room is yours.',
    rooms: ['TREASURE-ROOM'],
    needs: (s) => flag(s, 'THIEF-DEAD'),
    ready: (s) => flag(s, 'THIEF-DEAD'),
    after: ['thief'],
    done: (s) => taken(s, 'CHALICE') && roomOf(s, 'EGG') !== 'TREASURE-ROOM',
    hints: [
      'Look at everything on the floor, including anything of yours.',
      'TAKE CHALICE and TAKE EGG, along with anything else he stole from you.',
    ],
  },
  {
    id: 'canary', title: 'The clockwork canary', area: 'forest',
    lead: 'The egg holds a clockwork canary. Take it out into the forest and see what it does.',
    rooms: FOREST,
    bring: () => ['CANARY'],
    needs: eggOpen,
    ready: eggOpen,
    done: (s) => flag(s, 'SING-SONG') || (s.locs['BROKEN-CANARY'] !== 'BROKEN-EGG'),
    hints: [
      'It is clockwork, and it sings. It may find an audience here.',
      'WIND CANARY, then TAKE BAUBLE.',
    ],
  },
  {
    id: 'bauble', title: 'Something in the grass', area: 'forest',
    lead: 'The songbird dropped something for you.',
    rooms: FOREST,
    localOnly: true,
    ready: (s) => s.locs['BAUBLE'] === s.here,
    done: (s) => taken(s, 'BAUBLE'),
    hints: ['Look at the ground.', 'TAKE BAUBLE.'],
  },
  {
    id: 'flood', title: 'The rising water', area: 'dam',
    lead: 'That was the wrong button, and the room is filling up. You can plug the leak, or just leave.',
    rooms: ['MAINTENANCE-ROOM'],
    localOnly: true,
    ready: (s) => !!s.daemons['I-MAINT-ROOM']?.enabled,
    done: (s) => !s.daemons['I-MAINT-ROOM']?.enabled,
    hints: [
      'Something sticky would do it. Look at what is lying around in this room.',
      'OPEN TUBE, TAKE MATERIAL, PUT MATERIAL IN LEAK.',
    ],
  },
  {
    id: 'dam-power', title: 'Powering the dam', area: 'dam',
    lead: 'Opening the dam would drain the reservoir and uncover what is in it. First its controls need power, from the Maintenance Room north of the lobby.',
    rooms: ['MAINTENANCE-ROOM'],
    needs: (s) => flag(s, 'TROLL-DEAD'),
    done: (s) => flag(s, 'GATE-FLAG') || damOpened(s) || flag(s, 'MAINT-FLOODED'),
    hints: [
      'One of these buttons arms the control panel. The blue one is a mistake.',
      'PUSH YELLOW BUTTON. TAKE WRENCH and TAKE SCREWDRIVER too: you will need both.',
    ],
  },
  {
    id: 'dam', title: 'Opening the dam', area: 'dam',
    lead: 'The dam has a large metal bolt that opens its gates and drains the reservoir.',
    rooms: ['DAM-ROOM'],
    bring: () => ['WRENCH'],
    needs: (s) => flag(s, 'GATE-FLAG'),
    after: ['dam-power'],
    done: damOpened,
    hints: [
      'It takes the right tool, and the green bubble must be glowing. If it is not, the panel has no power: push the yellow button in the Maintenance Room.',
      'TURN BOLT WITH WRENCH. The reservoir takes about eight turns to drain.',
    ],
  },
  {
    id: 'trunk', title: 'The drained reservoir', area: 'dam',
    lead: 'With the gates open you can walk out onto the bed of the reservoir.',
    rooms: ['RESERVOIR'],
    needs: (s) => flag(s, 'LOW-TIDE'),
    after: ['dam'],
    done: (s) => taken(s, 'TRUNK'),
    hints: ['Low water uncovers things.', 'TAKE TRUNK.'],
  },
  {
    id: 'tide', title: 'Waiting for the water', area: 'dam',
    lead: 'The gates are open and the reservoir is draining.',
    rooms: ['DAM-ROOM', 'RESERVOIR-SOUTH'],
    localOnly: true,
    ready: (s) => damOpened(s) && !flag(s, 'LOW-TIDE'),
    after: ['dam'],
    done: (s) => flag(s, 'LOW-TIDE'),
    hints: ['Give it a few turns.', 'WAIT until the water has gone, then walk NORTH from Reservoir South.'],
  },
  {
    id: 'trident', title: 'Beyond the reservoir', area: 'dam',
    lead: 'North of the reservoir is a drowned city where a sea god left something behind.',
    rooms: ['ATLANTIS-ROOM'],
    needs: (s) => flag(s, 'TROLL-DEAD') && (flag(s, 'LOW-TIDE') || taken(s, 'TRUNK')),
    after: ['trunk'],
    done: (s) => taken(s, 'TRIDENT'),
    hints: ['It is his favourite weapon.', 'TAKE TRIDENT.'],
  },
  {
    id: 'loud', title: 'The Loud Room', area: 'dam',
    lead: 'There is a platinum bar in the Loud Room, east of the Round Room, but the noise makes it impossible to do anything there.',
    rooms: ['LOUD-ROOM'],
    needs: (s) => flag(s, 'TROLL-DEAD'),
    done: (s) => taken(s, 'BAR'),
    hints: [
      'Listen to what the room does to your words.',
      'There is a word for a sound that comes back to you. Try saying it.',
      'Type ECHO. Then TAKE BAR.',
    ],
  },
  {
    id: 'dome', title: 'The dome', area: 'temple',
    lead: 'Southeast of the Round Room is a dome with a temple beneath it. There is a railing, but no way down without help.',
    rooms: ['DOME-ROOM'],
    bring: () => ['MATCH', 'ROPE'],
    needs: (s) => flag(s, 'TROLL-DEAD'),
    done: (s) => flag(s, 'DOME-FLAG'),
    hints: [
      'You need something to climb down, and somewhere to fasten it.',
      'TIE ROPE TO RAILING, then go DOWN. You cannot climb back up, but there are other ways out. Bring the matches from the Dam Lobby.',
    ],
  },
  {
    id: 'torch', title: 'The torch', area: 'temple',
    lead: 'At the bottom of the rope is a torch that never burns out. It is a treasure as well as a light.',
    rooms: ['TORCH-ROOM'],
    needs: (s) => flag(s, 'DOME-FLAG'),
    after: ['dome'],
    done: (s) => taken(s, 'TORCH'),
    hints: [
      'It can save your lamp battery.',
      'TAKE TORCH, then TURN OFF LAMP. Never carry the torch anywhere that smells of gas.',
    ],
  },
  {
    id: 'hades', title: 'The gates of Hades', area: 'temple',
    lead: 'Down the hole behind the altar, spirits bar the way into the land of the dead. They have to be driven out with a ceremony.',
    rooms: ['ENTRANCE-TO-HADES'],
    bring: (s) => (flag(s, 'XB') ? ['BOOK', 'CANDLES', 'MATCH'] : ['MATCH', 'BELL', 'BOOK', 'CANDLES']),
    needs: (s) => flag(s, 'TROLL-DEAD') && seen(s, 'TORCH-ROOM'),
    after: ['torch'],
    done: (s) => flag(s, 'LLD-FLAG'),
    hints: [
      'Weapons are useless against spirits. It takes three proverbial objects from the temple, and a flame.',
      'The order is the proverbial one: bell, then book... but the candles must be lit in between. Do not dawdle.',
      'RING BELL, LIGHT MATCH, LIGHT CANDLES WITH MATCH, READ BOOK.',
    ],
  },
  {
    id: 'skull', title: 'The land of the dead', area: 'temple',
    lead: 'The spirits are gone, and the gate to the land of the dead is open.',
    rooms: ['LAND-OF-LIVING-DEAD'],
    needs: (s) => flag(s, 'LLD-FLAG'),
    after: ['hades'],
    done: (s) => taken(s, 'SKULL'),
    hints: ['One of the dead left something valuable.', 'TAKE SKULL.'],
  },
  {
    id: 'coffin', title: 'The gold coffin', area: 'temple',
    lead: 'East of the Temple is an Egyptian tomb with a gold coffin in it.',
    rooms: ['EGYPT-ROOM'],
    needs: (s) => seen(s, 'TORCH-ROOM'),
    after: ['dome'],
    done: (s) => taken(s, 'COFFIN') && taken(s, 'SCEPTRE'),
    hints: [
      'It is worth looking inside. It is also very heavy.',
      'OPEN COFFIN, TAKE SCEPTRE, TAKE COFFIN. Drop other things if you cannot lift it. To leave with it, PRAY at the altar.',
    ],
  },
  {
    id: 'rainbow', title: 'The rainbow', area: 'falls',
    lead: 'Everybody knows what is at the end of a rainbow. This one, in the canyon east of the house, answers to royal magic.',
    rooms: ['END-OF-RAINBOW', 'ARAGAIN-FALLS'],
    bring: () => ['SCEPTRE'],
    needs: (s) => taken(s, 'SCEPTRE'),
    after: ['coffin'],
    done: (s) => flag(s, 'RAINBOW-FLAG') || taken(s, 'POT-OF-GOLD'),
    hints: [
      'You need something that belonged to an Egyptian king.',
      'WAVE SCEPTRE. Never do that while standing on the rainbow itself.',
    ],
  },
  {
    id: 'pot', title: 'The end of the rainbow', area: 'falls',
    lead: 'The rainbow has become solid.',
    rooms: ['END-OF-RAINBOW'],
    needs: (s) => flag(s, 'POT-SEEN'),
    ready: (s) => flag(s, 'POT-SEEN'),
    after: ['rainbow'],
    done: (s) => taken(s, 'POT-OF-GOLD'),
    hints: ['Look what has appeared.', 'TAKE POT.'],
  },
  {
    id: 'bat', title: 'The bat', area: 'mine',
    lead: 'The coal mine is guarded by a vampire bat, sitting beside a jade figurine.',
    rooms: ['BAT-ROOM'],
    bring: () => ['GARLIC'],
    needs: (s) => flag(s, 'TROLL-DEAD'),
    done: (s) => taken(s, 'JADE'),
    hints: [
      'Folklore knows how to keep such creatures away.',
      'As long as you carry the garlic it will not touch you. TAKE JADE.',
    ],
  },
  {
    id: 'shaft', title: 'The basket in the shaft', area: 'mine',
    lead: 'There is a machine at the bottom of the mine, past a gap so narrow that you can only squeeze through empty-handed. The basket in the Shaft Room can carry things down for you.',
    rooms: ['SHAFT-ROOM'],
    bring: (s) => ['SCREWDRIVER', 'TORCH'].filter((o) => !inBasketOrBelow(s, o)),
    needs: (s) => taken(s, 'JADE') && taken(s, 'TORCH'),
    after: ['bat', 'torch'],
    done: (s) => diamondMade(s) || (inBasketOrBelow(s, 'TORCH') && inBasketOrBelow(s, 'SCREWDRIVER')),
    hints: [
      'You will want a light down there that is safe to leave behind, and a tool. The torch must not go near the gas anyway.',
      'PUT TORCH IN BASKET and PUT SCREWDRIVER IN BASKET. Carry on with the lamp. Do not lower the basket yet: you still need coal.',
    ],
  },
  {
    id: 'gas', title: 'The Gas Room', area: 'mine',
    lead: 'Below the Smelly Room there is a bracelet to be had, but the air is full of gas.',
    rooms: ['GAS-ROOM'],
    needs: (s) => taken(s, 'JADE'),
    after: ['bat'],
    done: (s) => taken(s, 'BRACELET'),
    hints: [
      'Your lamp is safe here. Any kind of flame is not.',
      'TAKE BRACELET.',
    ],
  },
  {
    id: 'coal', title: 'The coal', area: 'mine',
    lead: 'The machine at the bottom of the mine needs coal, and this mine still has some, below the ladder.',
    rooms: ['DEAD-END-5'],
    needs: (s) => taken(s, 'JADE'),
    after: ['bat'],
    done: (s) => s.locs['COAL'] !== 'DEAD-END-5',
    hints: ['It is lying around.', 'TAKE COAL. Then carry it back up to the basket in the Shaft Room.'],
  },
  {
    id: 'basket', title: 'Sending the basket down', area: 'mine',
    lead: 'The coal has to reach the machine at the bottom of the shaft, along with the torch and screwdriver.',
    rooms: ['SHAFT-ROOM'],
    bring: (s) => (s.locs['COAL'] === 'RAISED-BASKET' ? [] : ['COAL']),
    needs: (s) => s.locs['COAL'] !== 'DEAD-END-5',
    ready: (s) => s.locs['COAL'] !== 'DEAD-END-5',
    after: ['coal'],
    done: (s) => diamondMade(s) || !s.locs['COAL'] || BELOW_SHAFT.includes(roomOf(s, 'COAL') ?? ''),
    hints: [
      'The basket goes up and down.',
      'PUT COAL IN BASKET. When the torch and screwdriver are in it too, LOWER BASKET.',
    ],
  },
  {
    id: 'machine', title: 'The machine', area: 'mine',
    lead: 'Everything you need is now at the bottom of the shaft. Get to it through the narrow gap west of the Timber Room, and use the machine.',
    rooms: ['TIMBER-ROOM', 'LOWER-SHAFT', 'MACHINE-ROOM'],
    needs: (s) => BELOW_SHAFT.includes(roomOf(s, 'COAL') ?? ''),
    after: ['basket'],
    done: (s) => diamondMade(s),
    hints: [
      'The gap only lets you through with nothing at all in your hands, not even a lamp. The machine squeezes things very hard.',
      'DROP ALL and go WEST. TAKE TORCH, TAKE COAL, TAKE SCREWDRIVER from the basket, and go SOUTH. Coal, squeezed hard enough, becomes something better.',
      'In the Machine Room: OPEN LID, PUT COAL IN MACHINE, CLOSE LID, TURN SWITCH WITH SCREWDRIVER, OPEN LID.',
    ],
  },
  {
    id: 'diamond', title: 'Getting the diamond out', area: 'mine',
    lead: 'The machine has made a diamond. It has to leave the way the coal came in.',
    rooms: ['MACHINE-ROOM', 'LOWER-SHAFT', 'TIMBER-ROOM'],
    localOnly: true,
    ready: (s) => BELOW_SHAFT.includes(roomOf(s, 'DIAMOND') ?? ''),
    done: (s) => diamondMade(s) && !BELOW_SHAFT.includes(roomOf(s, 'DIAMOND') ?? ''),
    hints: [
      'You cannot carry anything through the gap, but the basket can go back up.',
      'TAKE DIAMOND, go NORTH, PUT DIAMOND IN BASKET, PUT TORCH IN BASKET, DROP ALL, and go EAST.',
      'Pick up your lamp and the rest in the Timber Room, walk back to the Shaft Room, and RAISE BASKET. Then TAKE DIAMOND and TAKE TORCH.',
    ],
  },
  {
    id: 'raise', title: 'Collecting the diamond', area: 'mine',
    lead: 'The diamond is in the basket, waiting to be hauled up from the Shaft Room.',
    rooms: ['SHAFT-ROOM'],
    needs: (s) => s.locs['DIAMOND'] === 'RAISED-BASKET',
    ready: (s) => s.locs['DIAMOND'] === 'RAISED-BASKET',
    done: (s) => s.locs['DIAMOND'] !== 'RAISED-BASKET',
    hints: ['Bring it up.', 'RAISE BASKET, TAKE DIAMOND, TAKE TORCH.'],
  },
  {
    id: 'boat', title: 'The pile of plastic', area: 'river',
    lead: 'The pile of plastic at the Dam Base is a boat, and it can take you down the Frigid River to the last treasures.',
    rooms: ['DAM-BASE'],
    bring: (s) => ['PUMP', ...['INFLATABLE-BOAT', 'INFLATED-BOAT'].filter((o) => roomOf(s, o) && roomOf(s, o) !== 'DAM-BASE')],
    needs: (s) => flag(s, 'RAINBOW-FLAG'),
    after: ['rainbow'],
    done: (s) => seen(s, 'SANDY-BEACH', 'SHORE') && !(roomOf(s, 'BUOY') ?? '').startsWith('RIVER'),
    hints: [
      'It needs air, and your lungs are not up to the job. Remember that plastic is easily punctured.',
      'INFLATE BOAT WITH PUMP. Drop anything sharp (sword, knife, axe, sceptre). Then ENTER BOAT and LAUNCH.',
    ],
  },
  {
    id: 'river', title: 'The Frigid River', area: 'river',
    lead: 'The current is carrying you towards a waterfall. There is something worth catching on the way.',
    rooms: ['RIVER-1', 'RIVER-2', 'RIVER-3', 'RIVER-4', 'RIVER-5'],
    localOnly: true,
    done: (s) => !s.here.startsWith('RIVER'),
    hints: [
      'Watch for something red in the water, and be ready to land on the east bank straight afterwards.',
      'WAIT until you see the buoy. Then TAKE BUOY and go EAST at once to land.',
    ],
  },
  {
    id: 'stranded', title: 'The way back', area: 'river',
    lead: 'This bank is cut off from home until you can walk across the rainbow at Aragain Falls.',
    rooms: ['ARAGAIN-FALLS', 'SANDY-BEACH', 'SANDY-CAVE', 'SHORE'],
    localOnly: true, optional: true,
    ready: (s) => !flag(s, 'RAINBOW-FLAG') && !inPlayer(s, 'SCEPTRE'),
    done: (s) => flag(s, 'RAINBOW-FLAG'),
    hints: [
      'Royal magic would do it, but you did not bring any.',
      'The sceptre from the gold coffin makes the rainbow solid. Without it there is no way home from here: RESTORE an earlier save, and WAVE SCEPTRE at the rainbow before taking the boat.',
    ],
  },
  {
    id: 'cliffs', title: 'A dead end by the river', area: 'river',
    lead: 'There is no way off this narrow beach on foot.',
    rooms: ['WHITE-CLIFFS-NORTH', 'WHITE-CLIFFS-SOUTH'],
    localOnly: true,
    done: () => false,
    hints: ['Get back on the water.', 'ENTER BOAT, LAUNCH, and carry on down the river.'],
  },
  {
    id: 'buoy', title: 'The buoy', area: 'river',
    lead: 'The buoy you pulled out of the river feels as if there is something inside.',
    rooms: ['SANDY-BEACH', 'SANDY-CAVE', 'SHORE', 'ARAGAIN-FALLS'],
    localOnly: true,
    ready: (s) => inPlayer(s, 'BUOY') || roomOf(s, 'BUOY') === s.here,
    done: (s) => taken(s, 'EMERALD'),
    hints: ['Have a look.', 'OPEN BUOY, then TAKE EMERALD.'],
  },
  {
    id: 'sand', title: 'The sandy cave', area: 'river',
    lead: 'There is a cave full of sand northeast of the beach, and something is buried in it.',
    rooms: ['SANDY-CAVE'],
    bring: () => ['SHOVEL'],
    needs: (s) => seen(s, 'SANDY-BEACH'),
    done: (s) => taken(s, 'SCARAB'),
    hints: [
      'Be persistent, but know when to stop.',
      'DIG SAND WITH SHOVEL four times in all, then TAKE SCARAB. A fifth dig would bury you.',
    ],
  },
  {
    id: 'grating', title: 'The grating', area: 'maze',
    lead: 'The pile of leaves in the clearing hides a grating. It is another way out of the maze, but it only unlocks from below.',
    rooms: ['GRATING-ROOM', 'GRATING-CLEARING'],
    localOnly: true, optional: true,
    done: (s) => flag(s, 'GRUNLOCK'),
    hints: [
      'You do not need it to finish the game. The key is with the skeleton in the maze.',
      'From below, in the Grating Room: UNLOCK GRATE WITH KEY, OPEN GRATE, and go UP.',
    ],
  },
  {
    id: 'mirror', title: 'The mirror', area: 'temple',
    lead: 'This mirror is a passage. There is an identical room in another part of the dungeon.',
    rooms: ['MIRROR-ROOM-1', 'MIRROR-ROOM-2'],
    localOnly: true, optional: true,
    done: (s) => seen(s, 'COLD-PASSAGE', 'TWISTING-PASSAGE', 'SMALL-CAVE')
      && seen(s, 'NARROW-PASSAGE', 'WINDING-PASSAGE', 'TINY-CAVE'),
    hints: [
      'Do not break it. Try getting in touch with it.',
      'RUB MIRROR. One side is near Hades, the other near the coal mine.',
    ],
  },
  {
    id: 'map', title: 'The final secret', area: 'end',
    lead: 'All the treasures are home, and a voice told you to look at them for the final secret.',
    rooms: ['LIVING-ROOM'],
    needs: (s) => flag(s, 'MAP-GIVEN'),
    ready: (s) => flag(s, 'MAP-GIVEN'),
    done: (s) => inPlayer(s, 'MAP') || s.won,
    hints: ['Something new is in the trophy case.', 'TAKE MAP and READ MAP.'],
  },
  {
    id: 'barrow', title: 'The stone barrow', area: 'end',
    lead: 'The map shows a path from the front of the house to a stone barrow, where your journey ends.',
    rooms: ['STONE-BARROW'],
    needs: (s) => flag(s, 'MAP-GIVEN'),
    done: (s) => s.won,
    hints: ['The door is open.', 'Go WEST.'],
  },
];

const TREASURES = ['EGG', 'CANARY', 'BAUBLE', 'PAINTING', 'BAG-OF-COINS', 'CHALICE', 'BAR', 'TRUNK',
  'TRIDENT', 'TORCH', 'SKULL', 'COFFIN', 'SCEPTRE', 'POT-OF-GOLD', 'JADE', 'BRACELET', 'DIAMOND',
  'EMERALD', 'SCARAB'];

/** Treasures that still have a job to do before they retire to the case. */
function stillNeeded(s: WorldState, o: string): boolean {
  switch (o) {
    case 'EGG': return !eggOpen(s);
    case 'CANARY': return !flag(s, 'SING-SONG');
    case 'TORCH': return !taken(s, 'DIAMOND');
    case 'SCEPTRE': return !flag(s, 'RAINBOW-FLAG');
    default: return false;
  }
}

function cargo(s: WorldState): string[] {
  return TREASURES.filter((o) => inPlayer(s, o) && !cased(s, o) && !stillNeeded(s, o));
}

export const ZORK1_HINTS: HintBook = {
  topics: TOPICS,
  cargo: {
    home: 'LIVING-ROOM',
    title: 'Taking your treasure home',
    areas: {
      PAINTING: 'cellar', 'BAG-OF-COINS': 'maze', CHALICE: 'maze', EGG: 'maze', CANARY: 'forest',
      BAUBLE: 'forest', BAR: 'dam', TRUNK: 'dam', TRIDENT: 'dam', TORCH: 'mine', SKULL: 'temple',
      COFFIN: 'temple', SCEPTRE: 'falls', 'POT-OF-GOLD': 'falls', JADE: 'mine', BRACELET: 'mine',
      DIAMOND: 'mine', EMERALD: 'river', SCARAB: 'river',
    },
    carrying: cargo,
    strays: (s) => TREASURES.filter((o) => (taken(s, o) || o === 'BAUBLE' || o === 'EMERALD')
      && !cased(s, o) && !inPlayer(s, o) && DATA.objects[o] !== undefined && !fset$(s, o, 'INVISIBLE')),
  },
  avoid: (s, room) =>
    (room === 'TREASURE-ROOM' && !flag(s, 'THIEF-DEAD'))
    || (room === 'BAT-ROOM' && !inPlayer(s, 'GARLIC') && !IN_MINE.includes(s.here))
    || room.startsWith('WHITE-CLIFFS'),
  deadly: (s, room) => room === 'GAS-ROOM'
    && inventory(s).some((o) => fset$(s, o, 'FLAMEBIT') && fset$(s, o, 'ONBIT')),
  roomNote: (s, room) => (room === 'BAT-ROOM' && !inPlayer(s, 'GARLIC')
    ? 'Without garlic the bat may snatch you up and drop you somewhere else. Just set off again from there.' : null),
  shortcuts: [
    {
      from: 'EAST-OF-HOUSE', to: 'KITCHEN',
      via: (s) => (fset$(s, 'KITCHEN-WINDOW', 'OPENBIT') ? null : ['open window', 'west']),
    },
    {
      from: 'KITCHEN', to: 'EAST-OF-HOUSE',
      via: (s) => (fset$(s, 'KITCHEN-WINDOW', 'OPENBIT') ? null : ['open window', 'east']),
    },
    {
      from: 'LIVING-ROOM', to: 'CELLAR',
      via: (s) => [
        ...(flag(s, 'RUG-MOVED') ? [] : ['move rug']),
        ...(fset$(s, 'TRAP-DOOR', 'OPENBIT') ? [] : ['open trap door']),
        'down',
      ],
    },
    { from: 'STUDIO', to: 'KITCHEN', cost: 3, via: (s) => (inventory(s).length <= 2 ? ['up'] : null) },
    {
      from: 'STUDIO', to: 'KITCHEN', cost: 40,
      via: (s) => (inventory(s).length > 2 && inPlayer(s, 'LAMP') ? ['drop all', 'take lamp', 'up'] : null),
      note: 'The chimney in the Studio is only wide enough for you, the lamp and one other thing: take a treasure with you too, and come back for the rest.',
    },
    { from: 'MIRROR-ROOM-1', to: 'MIRROR-ROOM-2', via: (s) => (flag(s, 'MIRROR-MUNG') ? null : ['rub mirror']) },
    { from: 'MIRROR-ROOM-2', to: 'MIRROR-ROOM-1', via: (s) => (flag(s, 'MIRROR-MUNG') ? null : ['rub mirror']) },
    { from: 'SOUTH-TEMPLE', to: 'FOREST-1', cost: 3, via: () => ['pray'] },
    { from: 'GRATING-ROOM', to: 'GRATING-CLEARING', cost: 3, via: (s) => {
      if (fset$(s, 'GRATE', 'OPENBIT')) return null;
      if (flag(s, 'GRUNLOCK')) return ['open grate', 'up'];
      return inPlayer(s, 'KEYS') ? ['unlock grate with key', 'open grate', 'up'] : null;
    } },
    { from: 'GRATING-CLEARING', to: 'GRATING-ROOM', via: (s) =>
      (flag(s, 'GRUNLOCK') && fset$(s, 'GRATE', 'OPENBIT') ? ['down'] : null) },
    { from: 'LOWER-SHAFT', to: 'TIMBER-ROOM', cost: 20, via: (s) => (inventory(s).length ? ['drop all', 'east'] : null),
      note: 'Put anything valuable in the basket before you drop the rest.' },
  ],
  fallback: [
    'There are nineteen treasures, and they all belong in the trophy case in the Living Room. If one has vanished, the thief probably has it.',
    'Places worth reaching: the forest, the gallery, the thief\'s hideaway, the dam and reservoir, the temple and Hades, the coal mine, the river, and the end of the rainbow.',
    'The full list: egg, canary, bauble, painting, coins, chalice, platinum bar, trunk, trident, torch, coffin, sceptre, skull, pot of gold, jade, bracelet, diamond, emerald and scarab. Only a perfect score of 350 opens the way to the ending.',
  ],
};
