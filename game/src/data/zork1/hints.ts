// Zork I's hint book. Order matters: when nothing in the current room needs a
// hint, the first open topic wins, so this runs roughly in playing order.
// tests/hints.test.ts checks it against the full 350-point playthrough.
import { seen, taken, type HintTopic } from '../../engine/hints';
import { fset$ } from '../../engine/world';

const MAZE = [
  ...Array.from({ length: 15 }, (_, i) => `MAZE-${i + 1}`),
  'DEAD-END-1', 'DEAD-END-2', 'DEAD-END-3', 'DEAD-END-4',
];

export const ZORK1_HINTS: HintTopic[] = [
  {
    id: 'house', title: 'Getting into the house',
    rooms: ['WEST-OF-HOUSE', 'NORTH-OF-HOUSE', 'SOUTH-OF-HOUSE', 'EAST-OF-HOUSE'],
    ready: () => true,
    done: (s) => seen(s, 'KITCHEN'),
    hints: [
      'The front door is boarded up for good. But houses have more than one side.',
      'Walk all the way around to the back and look closely at what is there.',
      'From West of House go NORTH, then EAST to get behind it. OPEN WINDOW, then go WEST.',
    ],
  },
  {
    id: 'lamp', title: 'Equipping yourself',
    rooms: ['KITCHEN', 'LIVING-ROOM', 'ATTIC'],
    done: (s) => s.locs['LAMP'] !== 'LIVING-ROOM' || seen(s, 'CELLAR'),
    hints: [
      'A great deal of this world is dark, and the dark is dangerous.',
      'The previous owner left useful things in the room west of the kitchen.',
      'In the Living Room, TAKE LAMP and TAKE SWORD. TURN ON LAMP before entering anywhere dark, and TURN OFF LAMP in daylight: the battery runs down.',
    ],
  },
  {
    id: 'trapdoor', title: 'The way underground',
    rooms: ['LIVING-ROOM'],
    done: (s) => seen(s, 'CELLAR'),
    hints: [
      'There is more to the Living Room than its owner wanted visitors to notice.',
      'What might a large, heavy rug be covering?',
      'MOVE RUG, OPEN TRAP DOOR, make sure the lamp is on, then go DOWN.',
    ],
  },
  {
    id: 'troll', title: 'The troll',
    rooms: ['TROLL-ROOM'],
    done: (s) => !!s.gflags['TROLL-DEAD'],
    hints: [
      'He is not interested in conversation, and he is not going to move.',
      'You will have to fight him. A proper weapon helps, and so does persistence.',
      'SAVE first. Then ATTACK TROLL WITH SWORD, and repeat until he falls. If you are badly wounded, retreat SOUTH and rest.',
    ],
  },
  {
    id: 'cellar-exit', title: 'Getting back to the surface',
    rooms: ['CELLAR', 'EAST-OF-CHASM', 'GALLERY', 'STUDIO'],
    done: (s) => !!s.gflags['THIEF-DEAD'] || !!s.gflags['MAGIC-FLAG'] || !!s.scoredCase['PAINTING'],
    hints: [
      'Somebody barred the trap door behind you. There are other ways up, though one of them is a squeeze.',
      'Explore south of the Cellar, past the chasm. There is a painting worth having, and a room where smoke once found its way out.',
      'From the Cellar go SOUTH, EAST, TAKE PAINTING, then NORTH to the Studio. Go UP the chimney carrying at most two things: the lamp and the painting.',
    ],
  },
  {
    id: 'case', title: 'What to do with treasure',
    rooms: ['LIVING-ROOM'],
    ready: (s) => Object.keys(s.scoredTakes).length > 0,
    done: (s) => Object.keys(s.scoredCase).length > 0,
    hints: [
      'Finding a treasure earns you something. Displaying it earns you more.',
      'There is a piece of furniture in the Living Room made for exactly this.',
      'In the Living Room, OPEN CASE, then PUT each treasure IN CASE. Things in the case are also safe from thieves.',
    ],
  },
  {
    id: 'tree', title: 'Something in the forest',
    rooms: ['PATH', 'FOREST-1', 'FOREST-2', 'FOREST-3'],
    done: (s) => taken(s, 'EGG'),
    hints: [
      'Not every treasure is underground.',
      'On the path north of the house, one tree has branches low enough to be useful.',
      'On the Forest Path directly north of the house, CLIMB TREE, then TAKE EGG.',
    ],
  },
  {
    id: 'maze', title: 'The maze',
    rooms: MAZE,
    done: (s) => seen(s, 'CYCLOPS-ROOM'),
    hints: [
      'All the rooms look alike. Making them look different is up to you.',
      'Drop a different object in each room to tell them apart, and draw a map. Going back the way you came often does not work.',
      'From the Troll Room: WEST, SOUTH, EAST, UP brings you to an unlucky adventurer. Take the coins and the key, but leave the bones alone.',
      'From the skeleton: SOUTHWEST, EAST, SOUTH, SOUTHEAST leads out of the maze to someone large and hungry.',
    ],
  },
  {
    id: 'cyclops', title: 'The cyclops',
    rooms: ['CYCLOPS-ROOM'],
    done: (s) => !!s.gflags['MAGIC-FLAG'] || !!s.gflags['CYCLOPS-FLAG'],
    hints: [
      'You will not win this one by force. He is hungry, though, and he has a family history.',
      'There is spicy food and something to drink in the kitchen. Or recall which Greek hero famously got the better of a cyclops.',
      'Say ODYSSEUS (or ULYSSES). He will flee, opening a shortcut east to the Living Room. Feeding him also works: GIVE LUNCH TO CYCLOPS, then OPEN BOTTLE and GIVE BOTTLE TO CYCLOPS.',
    ],
  },
  {
    id: 'thief', title: 'The thief',
    rooms: ['TREASURE-ROOM'],
    ready: (s) => seen(s, 'TREASURE-ROOM') || !!s.gflags['THIEF-HERE'] || !!s.gflags['CYCLOPS-FLAG'],
    done: (s) => !!s.gflags['THIEF-DEAD'],
    hints: [
      'Whatever he steals is not lost. He keeps it all in one place.',
      'His hideaway is up the stairs the cyclops was guarding. You fight better the higher your score, so there is no shame in coming back later.',
      'SAVE first. Carry the nasty knife from the Attic, go UP from the Cyclops Room, and ATTACK THIEF WITH KNIFE until he falls. Giving him a treasure first will distract him. Then collect the chalice and everything he stole.',
    ],
  },
  {
    id: 'egg', title: 'Opening the egg',
    rooms: ['UP-A-TREE'],
    ready: (s) => taken(s, 'EGG'),
    done: (s) => fset$(s, 'EGG', 'OPENBIT') || s.locs['EGG'] === null,
    hints: [
      'It is delicate, and you are not. Forcing it will ruin what is inside.',
      'Somebody underground has the nimble fingers this needs, and he loves valuable things.',
      'Let the thief have it: GIVE EGG TO THIEF, or simply let him steal it. When you defeat him in his Treasure Room, the egg will be there, open.',
    ],
  },
  {
    id: 'canary', title: 'The clockwork canary',
    rooms: ['PATH', 'FOREST-1', 'FOREST-2', 'FOREST-3', 'CLEARING', 'GRATING-CLEARING', 'UP-A-TREE'],
    ready: (s) => taken(s, 'CANARY'),
    done: (s) => !!s.gflags['SING-SONG'],
    hints: [
      'It is clockwork, and clockwork is meant to be set going.',
      'It sings. Perhaps it would like an audience of its own kind.',
      'Carry the canary out into the forest and WIND CANARY. Then TAKE BAUBLE.',
    ],
  },
  {
    id: 'grating', title: 'The grating',
    rooms: ['GRATING-CLEARING', 'GRATING-ROOM'],
    done: (s) => !!s.gflags['GRUNLOCK'],
    hints: [
      'That pile of leaves in the clearing is hiding something, but you cannot open it from above.',
      'It unlocks from below, from a room at the edge of the maze. The key is with an adventurer who no longer needs it.',
      'From the skeleton in the maze: SOUTHWEST, UP, EAST, UP, NORTHEAST. Then UNLOCK GRATE WITH KEY, OPEN GRATE, and go UP.',
    ],
  },
  {
    id: 'loud', title: 'The Loud Room',
    rooms: ['LOUD-ROOM'],
    done: (s) => taken(s, 'BAR'),
    hints: [
      'The room will not let you do anything until its acoustics are dealt with. Listen to what it does to your words.',
      'There is a word for a sound that comes back to you. Try saying it.',
      'Type ECHO. Then TAKE BAR.',
    ],
  },
  {
    id: 'flood', title: 'The rising water',
    rooms: ['MAINTENANCE-ROOM'],
    ready: (s) => !!s.daemons['I-MAINT-ROOM']?.enabled,
    done: (s) => !s.daemons['I-MAINT-ROOM']?.enabled,
    hints: [
      'That was the wrong button. You have a few turns before the room fills, and you can always just leave.',
      'The leak could be plugged with something sticky. Look at what is lying around in this room.',
      'OPEN TUBE, TAKE MATERIAL, PUT MATERIAL IN LEAK.',
    ],
  },
  {
    id: 'dam', title: 'The dam and the reservoir',
    rooms: ['DAM-ROOM', 'DAM-LOBBY', 'MAINTENANCE-ROOM', 'RESERVOIR-SOUTH', 'RESERVOIR-NORTH'],
    done: (s) => !!s.gflags['LOW-TIDE'],
    hints: [
      'All that water is covering something. The dam has controls, but they need power as well as muscle.',
      'North of the lobby is a room with tools and four coloured buttons. One arms the control panel on the dam. The blue one is a mistake.',
      'In the Maintenance Room, PUSH YELLOW BUTTON and TAKE WRENCH. On the dam, TURN BOLT WITH WRENCH, then wait about eight turns for the reservoir to drain.',
    ],
  },
  {
    id: 'trunk', title: 'The drained reservoir',
    rooms: ['RESERVOIR', 'RESERVOIR-SOUTH', 'RESERVOIR-NORTH'],
    ready: (s) => !!s.gflags['LOW-TIDE'],
    done: (s) => taken(s, 'TRUNK'),
    hints: [
      'Low water uncovers things.',
      'Take a walk across the mud where the reservoir used to be.',
      'From Reservoir South go NORTH and TAKE TRUNK. Keep going NORTH for a useful hand pump.',
    ],
  },
  {
    id: 'trident', title: 'Beyond the reservoir',
    rooms: ['RESERVOIR-NORTH', 'ATLANTIS-ROOM', 'SMALL-CAVE'],
    done: (s) => taken(s, 'TRIDENT'),
    hints: [
      'A sea god once left something behind around here.',
      'Look for a drowned city, north of the reservoir.',
      'From Reservoir North go NORTH to the Atlantis Room and TAKE TRIDENT.',
    ],
  },
  {
    id: 'mirror', title: 'The mirror',
    rooms: ['MIRROR-ROOM-1', 'MIRROR-ROOM-2'],
    // Solved once the player has been on both sides of it.
    done: (s) => seen(s, 'COLD-PASSAGE', 'TWISTING-PASSAGE', 'SMALL-CAVE')
      && seen(s, 'NARROW-PASSAGE', 'WINDING-PASSAGE', 'TINY-CAVE'),
    hints: [
      'It is more than a reflection. Do not break it.',
      'Looking is not enough. Try getting in touch with it.',
      'RUB MIRROR. It carries you to an identical room in another part of the dungeon, and back again. One side is near Hades, the other near the coal mine.',
    ],
  },
  {
    id: 'dome', title: 'The dome',
    rooms: ['DOME-ROOM'],
    done: (s) => !!s.gflags['DOME-FLAG'] || seen(s, 'TORCH-ROOM'),
    hints: [
      'It is a long way down, and that railing looks sturdy.',
      'You need something to climb down. There was some in the house, up where the lamp was needed.',
      'Fetch the rope from the Attic. Here, TIE ROPE TO RAILING, then go DOWN. You cannot climb back up, but there are other ways out.',
    ],
  },
  {
    id: 'torch', title: 'The torch',
    rooms: ['TORCH-ROOM'],
    done: (s) => taken(s, 'TORCH'),
    hints: [
      'Light and treasure need not be different things.',
      'That torch never burns out, so it can save your lamp battery.',
      'TAKE TORCH, then TURN OFF LAMP. Just never carry the torch anywhere that smells of gas.',
    ],
  },
  {
    id: 'temple', title: 'The coffin, and leaving the temple',
    rooms: ['EGYPT-ROOM', 'NORTH-TEMPLE', 'SOUTH-TEMPLE'],
    done: (s) => !!s.scoredCase['COFFIN'],
    hints: [
      'The gold coffin east of the temple is worth having, but it will not fit down the hole by the altar. Consider what people do in temples.',
      'Read the inscription in the Temple. It suggests a way out for the devout.',
      'In the Egyptian Room, OPEN COFFIN, TAKE SCEPTRE, TAKE COFFIN (drop other things if it is too heavy). At the Altar, PRAY: you will be carried to the forest with everything you hold.',
    ],
  },
  {
    id: 'hades', title: 'The gates of Hades',
    rooms: ['ENTRANCE-TO-HADES', 'LAND-OF-LIVING-DEAD'],
    done: (s) => taken(s, 'SKULL'),
    hints: [
      'Weapons are useless against spirits. This calls for a ceremony.',
      'The proverbial three objects are all in the temple and at its altar. You will also need a flame: look in the Dam Lobby.',
      'Bring the bell, the candles, the book and the matches. The order is the proverbial one: bell, then candles, then book. Do not dawdle between them.',
      'RING BELL, LIGHT MATCH, LIGHT CANDLES WITH MATCH, READ BOOK. Then go SOUTH and TAKE SKULL.',
    ],
  },
  {
    id: 'rainbow', title: 'The rainbow',
    rooms: ['END-OF-RAINBOW', 'ARAGAIN-FALLS', 'CANYON-VIEW', 'CANYON-BOTTOM'],
    ready: (s) => seen(s, 'END-OF-RAINBOW', 'ARAGAIN-FALLS'),
    done: (s) => taken(s, 'POT-OF-GOLD'),
    hints: [
      'Everybody knows what is supposed to be at the end of a rainbow.',
      'It takes a touch of royal magic. Something from an Egyptian burial would do.',
      'At End of Rainbow (from Canyon View go down twice, then north), WAVE SCEPTRE, then TAKE POT. The sceptre is inside the gold coffin. The rainbow can now be walked across, but never wave the sceptre while standing on it.',
    ],
  },
  {
    id: 'bat', title: 'The bat',
    rooms: ['SQUEEKY-ROOM', 'BAT-ROOM', 'MINE-ENTRANCE'],
    ready: (s) => seen(s, 'SQUEEKY-ROOM', 'BAT-ROOM'),
    done: (s) => taken(s, 'JADE'),
    hints: [
      'That squeaking has fangs. Folklore knows how to keep such creatures away.',
      'What do vampires hate? There was some in the kitchen.',
      'Carry the garlic (in the brown sack on the kitchen table) when you enter the Bat Room. Then TAKE JADE.',
    ],
  },
  {
    id: 'gas', title: 'The bad smell',
    rooms: ['SMELLY-ROOM', 'GAS-ROOM'],
    done: (s) => taken(s, 'BRACELET'),
    hints: [
      'Trust your nose. That smell and an open flame do not mix.',
      'Your lamp is electric, so it is safe. A torch, candles or a match are not.',
      'Leave the torch behind (the basket in the Shaft Room is a good place), light the lamp, go DOWN from the Smelly Room and TAKE BRACELET.',
    ],
  },
  {
    id: 'coal-mine', title: 'The coal mine',
    rooms: ['MINE-1', 'MINE-2', 'MINE-3', 'MINE-4', 'LADDER-TOP', 'LADDER-BOTTOM', 'DEAD-END-5'],
    done: (s) => s.locs['COAL'] !== 'DEAD-END-5',
    hints: [
      'It is another maze, but a small one. Drop something to mark your way.',
      'The way on is down, and it leads to a ladder. What does one find in a coal mine?',
      'From the Gas Room: EAST, NORTHEAST, SOUTHEAST, SOUTHWEST, DOWN, DOWN, SOUTH. Then TAKE COAL.',
    ],
  },
  {
    id: 'diamond', title: 'The shaft and the machine',
    rooms: ['SHAFT-ROOM', 'TIMBER-ROOM', 'LOWER-SHAFT', 'MACHINE-ROOM'],
    done: (s) => taken(s, 'DIAMOND'),
    hints: [
      'You can squeeze through the narrow passage at the bottom only if you carry nothing at all, not even a light. Yet things can reach the other side another way.',
      'The basket in the Shaft Room goes to the bottom of the shaft. Send down a light that never burns out, and whatever the machine there needs.',
      'The machine squeezes things very hard. Coal, squeezed hard enough, becomes something better. Its switch needs a screwdriver, from the Maintenance Room by the dam.',
      'In the Shaft Room, PUT TORCH, COAL and SCREWDRIVER IN BASKET one at a time, then LOWER BASKET. Walk down with the lamp to the Timber Room, drop everything and go WEST. Take the three things from the basket, go SOUTH, OPEN LID, PUT COAL IN MACHINE, CLOSE LID, TURN SWITCH WITH SCREWDRIVER, OPEN LID, TAKE DIAMOND. Send the diamond and torch back up in the basket.',
    ],
  },
  {
    id: 'boat', title: 'The pile of plastic',
    rooms: ['DAM-BASE'],
    done: (s) => seen(s, 'RIVER-1'),
    hints: [
      'It would be more use with some air in it. Your lungs are not up to the job.',
      'There is a hand pump on the far side of the reservoir. And remember that plastic is easily punctured.',
      'With the pump from Reservoir North: INFLATE BOAT WITH PUMP. Leave behind anything sharp (sword, knife, axe, sceptre). Then ENTER BOAT and LAUNCH.',
    ],
  },
  {
    id: 'river', title: 'The Frigid River',
    rooms: ['RIVER-1', 'RIVER-2', 'RIVER-3', 'RIVER-4', 'RIVER-5'],
    done: (s) => taken(s, 'EMERALD'),
    hints: [
      'The current does the work, but you do not want to find out where it ends. Watch the water as well as the banks.',
      'Something red is floating downstream. Grab it as you pass, then get ashore on the east side.',
      'WAIT until you see the buoy, then TAKE BUOY and go EAST to land at once. On the beach, OPEN BUOY and TAKE EMERALD.',
    ],
  },
  {
    id: 'sand', title: 'The sandy cave',
    rooms: ['SANDY-BEACH', 'SANDY-CAVE'],
    done: (s) => taken(s, 'SCARAB'),
    hints: [
      'A shovel, and a cave full of sand. Somebody is making a suggestion.',
      'Be persistent, but know when to stop.',
      'TAKE SHOVEL on the beach, go NORTHEAST, and DIG SAND WITH SHOVEL four times. Then TAKE SCARAB. A fifth dig would bury you.',
    ],
  },
  {
    id: 'explore', title: 'What to do next',
    rooms: [],
    ready: (s) => seen(s, 'KITCHEN'),
    done: (s) => !!s.gflags['MAP-GIVEN'],
    hints: [
      'The trophy case in the Living Room is meant to be full. There are nineteen treasures.',
      'Places worth reaching: the forest, the gallery, the thief\'s hideaway, the dam and reservoir, the temple and Hades, the coal mine, the river, and the end of the rainbow.',
      'Treasures you should have in the case: egg, canary, bauble, painting, coins, chalice, platinum bar, trunk, trident, torch, coffin, sceptre, skull, pot of gold, jade, bracelet, diamond, emerald and scarab. If one has vanished, the thief has it. Only a perfect score of 350 opens the way to the ending.',
    ],
  },
  {
    id: 'barrow', title: 'The final secret',
    rooms: ['LIVING-ROOM', 'WEST-OF-HOUSE', 'STONE-BARROW'],
    ready: (s) => !!s.gflags['MAP-GIVEN'],
    done: (s) => s.won,
    hints: [
      'A voice told you where to look. Do as it says.',
      'Something new is in the trophy case. Read it, then go back to where your adventure began.',
      'TAKE MAP. From West of House go SOUTHWEST to the stone barrow, then WEST.',
    ],
  },
];
