// Zork II's hint book, in rough playing order. See data/zork1/hints.ts.
// tests/hints.test.ts checks it against the full 400-point playthrough.
import { seen, taken, type HintTopic } from '../../engine/hints';
import { fset$, roomOf } from '../../engine/world';
import type { WorldState } from '../../engine/types';

const DIAMOND = Array.from({ length: 9 }, (_, i) => `DIAMOND-${i + 1}`);
const BANK = ['BANK-ENTRANCE', 'TELLER-WEST', 'TELLER-EAST', 'VIEWING-WEST', 'VIEWING-EAST',
  'SMALL-ROOM', 'VAULT', 'DEPOSITORY', 'OFFICE'];
/** The rooms you can only leave by the bucket. */
const ABOVE_WELL = ['WELL-TOP', 'TEA-ROOM', 'MAGNET-ROOM', 'MACHINE-ROOM', 'CAGE-ROOM'];
const LEDGES = ['LEDGE-1', 'LIBRARY', 'LEDGE-2', 'SAFE-ROOM', 'VAIR-1', 'VAIR-2', 'VAIR-3', 'VAIR-4'];
const MIST = ['DEAD-PALANTIR-1', 'DEAD-PALANTIR-2', 'DEAD-PALANTIR-3', 'DEAD-PALANTIR-4'];

const inBank = (s: WorldState, obj: string) => taken(s, obj) && BANK.includes(roomOf(s, obj) ?? '');
const demonFreed = (s: WorldState) =>
  !!s.locs['GENIE'] || !!s.gflags['GENIE-READY'] || taken(s, 'WAND');

export const ZORK2_HINTS: HintTopic[] = [
  {
    id: 'mist', title: 'The rooms of mist',
    rooms: MIST,
    ready: (s) => MIST.includes(s.here),
    done: (s) => !MIST.includes(s.here),
    hints: [
      'You have died, but that need not be the end of it.',
      'Something at the far end of the mist may be willing to send you back.',
      'Keep going WEST. You will be returned to the barrow, though not an unlimited number of times.',
    ],
  },
  {
    id: 'barrow', title: 'Setting out',
    rooms: ['INSIDE-BARROW', 'NARROW-TUNNEL', 'FOOT-BRIDGE', 'GREAT-CAVERN', 'SHALLOW-FORD'],
    ready: () => true,
    done: (s) => seen(s, 'DARK-TUNNEL'),
    hints: [
      'There is no going back the way you came, so look around you before you set off.',
      'Your old lamp and sword are here. Both will be wanted, and it is dark further south.',
      'TAKE SWORD, TAKE LAMP, TURN ON LAMP, then go SOUTH, SOUTH, SOUTH, SOUTHWEST, SOUTH.',
    ],
  },
  {
    id: 'gazebo', title: 'The garden',
    rooms: ['DARK-TUNNEL', 'GARDEN-NORTH', 'FORMAL-GARDEN', 'GAZEBO-ROOM', 'TOPIARY-ROOM'],
    done: (s) => s.locs['TEAPOT'] !== 'GAZEBO-TABLE' && s.locs['PLACE-MAT'] !== 'GAZEBO-TABLE',
    hints: [
      'Somebody was in the middle of tea. They will not miss a few things.',
      'Look inside the gazebo at the north end of the garden. Everything on the table has a use.',
      'From the Dark Tunnel go SOUTHEAST, then IN. Take the teapot, place mat, letter opener, matchbook and newspaper.',
    ],
  },
  {
    id: 'riddle', title: 'The riddle',
    rooms: ['RIDDLE-ROOM'],
    done: (s) => fset$(s, 'RIDDLE-DOOR', 'OPENBIT'),
    hints: [
      'Tall as a house and round as a cup, but nobody says it stands above the ground.',
      'What do you draw up, though not with a pencil and not with horses?',
      'It is a well. Type ANSWER WELL.',
    ],
  },
  {
    id: 'necklace', title: 'Past the riddle door',
    rooms: ['PEARL-ROOM'],
    ready: (s) => fset$(s, 'RIDDLE-DOOR', 'OPENBIT'),
    done: (s) => taken(s, 'PEARL'),
    hints: [
      'Answering riddles has its rewards.',
      'Look in the room just beyond the stone door.',
      'From the Riddle Room go EAST and TAKE NECKLACE.',
    ],
  },
  {
    id: 'well', title: 'The bucket',
    rooms: ['WELL-BOTTOM'],
    done: (s) => seen(s, 'WELL-TOP'),
    hints: [
      'This is a well. The bucket goes up and down, but it needs a reason.',
      'What does a well bucket normally carry? Something from the tea table could bring you some.',
      'FILL TEAPOT WITH WATER at a stream (the Deep Ford, for example). Here, ENTER BUCKET, then POUR WATER IN BUCKET.',
    ],
  },
  {
    id: 'cakes', title: 'The tea party',
    rooms: ['TEA-ROOM', 'POSTS-ROOM', 'POOL-ROOM'],
    done: (s) => taken(s, 'CANDY') && s.here !== 'POSTS-ROOM' && s.here !== 'POOL-ROOM',
    hints: [
      'A certain young lady called Alice had an experience like this. The cakes do not all do the same thing, and some are fatal.',
      'The green cake is safe to eat here. The others have writing too small to read, unless you look through something that magnifies.',
      'Once you are small there is a pool in the way, and one of the cakes says "Evaporate". Another says "Enlarge", which is how you get back.',
      'TAKE RED CAKE, TAKE BLUE CAKE, EAT GREEN CAKE. Go EAST, THROW RED CAKE IN POOL, TAKE CANDY, go WEST, and EAT BLUE CAKE. Eat the blue one only in the Posts Room, and never open the flask.',
    ],
  },
  {
    id: 'carousel', title: 'The spinning room and the machine',
    rooms: ['CAROUSEL-ROOM', 'MAGNET-ROOM', 'MACHINE-ROOM'],
    done: (s) => !!s.gflags['CAROUSEL-FLIP-FLAG'],
    hints: [
      'While that round room is spinning, the direction you choose hardly matters. Just keep trying until you come out where you want.',
      'It can be stopped from a machine room, reached by way of the riddle door, the well and the tea room. But that machinery is deadly to touch.',
      'Deadly to you, that is. There is a robot nearby who takes orders: speak to him by name, with a comma.',
      'In the Low Room: ROBOT, GO EAST. Follow him EAST, then ROBOT, PRESS THE TRIANGULAR BUTTON.',
    ],
  },
  {
    id: 'cage', title: 'The red sphere',
    rooms: ['CAGE-ROOM', 'IN-CAGE'],
    done: (s) => taken(s, 'PALANTIR-1'),
    hints: [
      'It looks too easy, and it is. Do not come here alone.',
      'You will be trapped, and you are not strong enough to free yourself. Somebody made of metal is.',
      'In the Machine Room say ROBOT, GO SOUTH, and follow him SOUTH. TAKE RED SPHERE, then ROBOT, LIFT THE CAGE. Then TAKE RED SPHERE again.',
    ],
  },
  {
    id: 'well-down', title: 'Getting back down the well',
    rooms: ABOVE_WELL,
    ready: (s) => ABOVE_WELL.includes(s.here),
    done: (s) => !ABOVE_WELL.includes(s.here),
    hints: [
      'The bucket went up when it was full. You can work out the rest.',
      'The water in the bucket will not last for ever. Give it time.',
      'Wait in the Tea Room, which is lit, until the water has evaporated (up to a hundred turns). Then at the top of the well ENTER BUCKET and WAIT.',
    ],
  },
  {
    id: 'violin', title: 'After the spinning stops',
    rooms: ['CAROUSEL-ROOM'],
    ready: (s) => !!s.gflags['CAROUSEL-FLIP-FLAG'],
    done: (s) => taken(s, 'VIOLIN'),
    hints: [
      'You heard a thump when it stopped.',
      'Something that was whirling around with the room has come to rest in it.',
      'In the Carousel Room, OPEN BOX, then TAKE VIOLIN.',
    ],
  },
  {
    id: 'tiny-door', title: 'The door with two keyholes',
    rooms: ['TINY-ROOM', 'DREARY-ROOM'],
    done: (s) => taken(s, 'PALANTIR-2'),
    hints: [
      'The key is closer than you think: it is in the lock, on the wrong side.',
      'It is an old trick. Push the key out, and have something under the door to catch it. The tea table had what you need.',
      'OPEN LID, PUT MAT UNDER DOOR, PUT OPENER IN KEYHOLE, TAKE MAT.',
      'Then TAKE KEY, TAKE OPENER, UNLOCK DOOR WITH KEY, OPEN DOOR, go NORTH, and TAKE BLUE SPHERE.',
    ],
  },
  {
    id: 'dragon', title: 'The dragon',
    rooms: ['DRAGON-ROOM', 'STONE-BRIDGE', 'COOL-ROOM'],
    ready: (s) => seen(s, 'DRAGON-ROOM'),
    done: (s) => !!s.gflags['ICE-MELTED'],
    hints: [
      'Your sword will not hurt him, but it does get his attention. Do not overdo it.',
      'An annoyed dragon will follow you. He is proud, and has never seen a rival, or a mirror.',
      'Lead him to the Ice Room, annoying him just enough on the way to keep him interested.',
      'ATTACK DRAGON WITH SWORD, SOUTH, ATTACK DRAGON WITH SWORD, SOUTH, ATTACK DRAGON WITH SWORD, WEST.',
    ],
  },
  {
    id: 'ice', title: 'The glacier',
    rooms: ['GLACIER-ROOM'],
    done: (s) => !!s.gflags['ICE-MELTED'],
    hints: [
      'No match or lamp is going to melt that.',
      'You need an enormous flame. Something that lives nearby can breathe one.',
      'Annoy the dragon so that he follows you here: hit him with the sword once in his room, once on the Stone Bridge and once in the Cool Room, then come WEST.',
    ],
  },
  {
    id: 'princess', title: 'The dragon\'s prisoner',
    rooms: ['DRAGON-LAIR', 'GAZEBO-ROOM', 'GARDEN-NORTH'],
    ready: (s) => seen(s, 'DRAGON-LAIR'),
    done: (s) => taken(s, 'GOLD-KEY'),
    hints: [
      'Be polite. She is grateful to be rescued, and gratitude can be worth something.',
      'Once awake she knows where she is going. It would be wise to be there when she arrives.',
      'KISS PRINCESS (or just open the chest) to wake her, then follow her to the gazebo in the garden. WAIT there until the unicorn comes: she will give you a gold key.',
    ],
  },
  {
    id: 'chest', title: 'The dragon\'s hoard',
    rooms: ['DRAGON-LAIR'],
    done: (s) => taken(s, 'STATUETTE'),
    hints: [
      'Dragons are known for collecting things.',
      'The hinges are rusty, not locked.',
      'OPEN CHEST, repeating it until it gives. Then TAKE STATUETTE.',
    ],
  },
  {
    id: 'bank', title: 'The Bank of Zork',
    rooms: BANK,
    ready: (s) => seen(s, 'BANK-ENTRANCE'),
    done: (s) => taken(s, 'BILLS') && taken(s, 'PORTRAIT'),
    hints: [
      'The vault has no door. But one of the things in the Safety Depository is not as solid as it looks.',
      'You can walk through the shimmering curtain. Where it takes you depends on how you last entered the Depository.',
      'Take the portrait from the Chairman\'s Office, south of the Depository. Coming back north from the office sets the curtain for a small room, and that room\'s wall sets it for the vault.',
      'From the office go NORTH, WALK THROUGH CURTAIN, WALK THROUGH SOUTH WALL, WALK THROUGH CURTAIN. In the Vault, TAKE BILLS, then WALK THROUGH NORTH WALL. Do not linger in the vault.',
    ],
  },
  {
    id: 'bank-exit', title: 'Leaving the bank with the loot',
    rooms: BANK,
    ready: (s) => inBank(s, 'BILLS') || inBank(s, 'PORTRAIT'),
    done: (s) => !inBank(s, 'BILLS') && !inBank(s, 'PORTRAIT'),
    hints: [
      'The doors object to stolen goods. Not every way out is a door.',
      'The curtain can also take you out of the bank, if you have just come in from one of the tellers\' rooms.',
      'In the Depository, DROP BILLS and DROP PORTRAIT. Go WEST, then WEST again to come back in. Take both, WALK THROUGH CURTAIN, and go SOUTH.',
    ],
  },
  {
    id: 'ruby', title: 'Beyond the melted ice',
    rooms: ['GLACIER-ROOM', 'LAVA-ROOM'],
    ready: (s) => !!s.gflags['ICE-MELTED'],
    done: (s) => taken(s, 'RUBY'),
    hints: [
      'The flood opened more than one new path.',
      'There is now a passage west of the Ice Room.',
      'From the Ice Room go WEST to the Lava Room and TAKE RUBY.',
    ],
  },
  {
    id: 'balloon', title: 'The basket in the volcano',
    rooms: ['VOLCANO-BOTTOM', 'VOLCANO-VIEW'],
    ready: (s) => seen(s, 'VOLCANO-BOTTOM'),
    done: (s) => seen(s, 'VAIR-1', 'VAIR-2') || taken(s, 'COIN'),
    hints: [
      'A basket, a big cloth bag and a metal receptacle. Hot air rises.',
      'Burn something in the receptacle. Old news would do.',
      'ENTER BASKET, OPEN RECEPTACLE, PUT NEWSPAPER IN RECEPTACLE, LIGHT MATCH, BURN NEWSPAPER. Then WAIT. The newspaper and matches are in the gazebo.',
    ],
  },
  {
    id: 'ledge', title: 'The narrow ledge',
    rooms: ['VAIR-1', 'VAIR-2', 'LEDGE-1', 'LIBRARY'],
    done: (s) => taken(s, 'COIN') && taken(s, 'STAMP'),
    hints: [
      'Steer for the ledge as you float past, and do not let your transport leave without you.',
      'The braided wire on the basket can be tied to the hook on the ledge. And some books are worth opening.',
      'Beside the small ledge, go WEST, TIE WIRE TO HOOK, OUT, TAKE COIN. Then SOUTH, READ PURPLE BOOK, TAKE STAMP, NORTH.',
    ],
  },
  {
    id: 'safe', title: 'The rusty box',
    rooms: ['LEDGE-2', 'SAFE-ROOM'],
    done: (s) => taken(s, 'CROWN'),
    hints: [
      'Someone tried to chip it open and failed. More force is called for, from a safe distance.',
      'The odd brick from the Marble Hall is not masonry, and the black string from the Cobwebby Corridor is not for tying parcels.',
      'PUT BRICK IN HOLE, PUT STRING IN BRICK, LIGHT MATCH, BURN STRING, and go NORTH at once. After the bang, go SOUTH, TAKE CROWN, NORTH, and leave in the balloon: the ledge will not last.',
    ],
  },
  {
    id: 'balloon-down', title: 'Flying the balloon',
    rooms: LEDGES,
    ready: (s) => LEDGES.includes(s.here),
    done: (s) => !LEDGES.includes(s.here),
    hints: [
      'Fire lifts you. Less fire does the opposite.',
      'Untie before you leave. The lid of the receptacle controls the heat.',
      'ENTER BASKET, UNTIE WIRE, and WAIT to rise to the next ledge. To come down, CLOSE RECEPTACLE and WAIT, then OUT at the bottom. There is a second, wider ledge further up.',
    ],
  },
  {
    id: 'lizard', title: 'The lizard on the door',
    rooms: ['GUARDIAN-ROOM'],
    done: (s) => seen(s, 'WIZARDS-WORKSHOP'),
    hints: [
      'You cannot beat it, but it does have an appetite.',
      'It would love candied grasshoppers. And the door still needs a delicate sort of key.',
      'GIVE CANDY TO LIZARD (the candy is at the tea party). Then UNLOCK DOOR WITH GOLD KEY (from the princess), OPEN DOOR, and go SOUTH.',
    ],
  },
  {
    id: 'aquarium', title: 'The aquarium',
    rooms: ['AQUARIUM-ROOM'],
    done: (s) => taken(s, 'PALANTIR-3'),
    hints: [
      'Do not go in for a swim. The occupant should come out instead.',
      'Aquariums are made of glass.',
      'THROW SWORD AT AQUARIUM, then TAKE CLEAR SPHERE.',
    ],
  },
  {
    id: 'stands', title: 'The three stands',
    rooms: ['WORKBENCH-ROOM'],
    done: (s) => taken(s, 'PALANTIR-4'),
    hints: [
      'Three empty stands. You may have seen things of about the right shape.',
      'There are three crystal spheres: one past the robot\'s machine room, one behind the door with two keyholes, one in the aquarium. Match the colours.',
      'PUT RED SPHERE IN RUBY STAND, PUT BLUE SPHERE IN SAPPHIRE STAND, PUT CLEAR SPHERE IN DIAMOND STAND. Then TAKE BLACK SPHERE.',
    ],
  },
  {
    id: 'pentagram', title: 'The pentagram',
    rooms: ['PENTAGRAM-ROOM'],
    done: demonFreed,
    hints: [
      'A pentagram is for summoning. Something has to go in the middle.',
      'The Wizard keeps a servant imprisoned, and a certain dark sphere is the key to him.',
      'Make the black sphere at the Wizard\'s workbench, then PUT BLACK SPHERE ON PENTAGRAM.',
    ],
  },
  {
    id: 'demon-fee', title: 'The demon\'s fee',
    rooms: ['PENTAGRAM-ROOM'],
    ready: (s) => !!s.locs['GENIE'],
    done: (s) => !!s.gflags['GENIE-READY'] || taken(s, 'WAND'),
    hints: [
      'He does not work for nothing, and he has expensive tastes.',
      'This is what your treasures were for. He wants ten of them.',
      'GIVE each of these TO DEMON: statuette, crown, violin, necklace, coin, stamp, ruby, bills, portrait and gold key. You may need several trips.',
    ],
  },
  {
    id: 'demon-wish', title: 'One favour',
    rooms: ['PENTAGRAM-ROOM'],
    ready: (s) => !!s.gflags['GENIE-READY'],
    done: (s) => taken(s, 'WAND'),
    hints: [
      'You get one service, so choose what you could use again and again.',
      'What gives the Wizard his power?',
      'Type DEMON, GIVE ME THE WAND. Then TAKE WAND.',
    ],
  },
  {
    id: 'menhir', title: 'The menhir',
    rooms: ['MENHIR-ROOM', 'KENNEL'],
    done: (s) => taken(s, 'COLLAR'),
    hints: [
      'It weighs tons, and it has a letter on it. You know someone who is fond of that letter.',
      'You need the Wizard\'s magic, not muscle. Which of his spells would make a heavy thing light?',
      'With the Wizard\'s wand: WAVE WAND AT MENHIR, then INCANT FLOAT. Go SOUTHWEST at once, TAKE COLLAR, and go NORTHEAST before it settles.',
    ],
  },
  {
    id: 'diamond', title: 'The oddly-angled rooms',
    rooms: DIAMOND,
    done: (s) => !!s.gflags['DIAMOND-SOLVE'],
    hints: [
      'These rooms are laid out in a shape that Babe Flathead would have recognised. His club is lying around somewhere.',
      'It is a baseball diamond. Run the bases in order, and watch the little window in the floor: it glows brighter as you make progress.',
      'Wander until the window is flickering dimly. Then go SOUTHEAST, NORTHEAST, NORTHWEST, SOUTHWEST. Any wrong turn means starting again. When you hear a rusty squeal, go to the middle room and then DOWN.',
    ],
  },
  {
    id: 'cerberus', title: 'The three-headed dog',
    rooms: ['CERBERUS-ROOM'],
    done: (s) => !!s.gflags['CERBERUS-LEASHED'],
    hints: [
      'Three heads or not, it is still a dog.',
      'It wants to belong to somebody. There is something its size in a kennel, behind a very large stone.',
      'Fetch the collar from under the menhir, then PUT COLLAR ON DOG. Do not take it off again.',
    ],
  },
  {
    id: 'crypt', title: 'The crypt',
    rooms: ['CRYPT-ANTEROOM', 'CRYPT-ROOM'],
    done: (s) => s.won,
    hints: [
      'Not everything is easier to see with a light.',
      'Inside the crypt, try being brave.',
      'OPEN CRYPT DOOR, go SOUTH, and TURN OFF LAMP. Then OPEN SECRET DOOR and go SOUTH.',
    ],
  },
  {
    id: 'explore', title: 'What to do next',
    rooms: [],
    ready: (s) => seen(s, 'DARK-TUNNEL'),
    done: demonFreed,
    hints: [
      'There is no trophy case here, but keep every treasure you find. Somebody will want them later.',
      'You are looking for ten treasures and three crystal spheres. The spinning Carousel Room is the hub that leads to all of them.',
      'Work through these: the riddle door and the well, the tea party, the robot, the dragon and his prisoner, the bank, the volcano, and finally the Wizard\'s own rooms, southwest of the Cobwebby Corridor.',
    ],
  },
  {
    id: 'endgame', title: 'With the wand in hand',
    rooms: [],
    ready: (s) => taken(s, 'WAND'),
    done: (s) => s.won,
    hints: [
      'You now have the Wizard\'s power. One obstacle was waiting for it.',
      'Go south from the Carousel Room. Past the menhir and the oddly-angled rooms, something is guarding a tomb.',
      'Float the menhir for the collar, solve the oddly-angled rooms, put the collar on the dog, and in the crypt turn off your light to find the secret door.',
    ],
  },
];
