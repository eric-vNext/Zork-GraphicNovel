// Zork II's hint plan, in playing order. See data/zork1/hints.ts.
import { seen, taken, type HintBook, type HintTopic } from '../../engine/hints';
import { fset$, inPlayer, roomOf } from '../../engine/world';
import type { WorldState } from '../../engine/types';

const DIAMOND = Array.from({ length: 9 }, (_, i) => `DIAMOND-${i + 1}`);
const BANK = ['BANK-ENTRANCE', 'TELLER-WEST', 'TELLER-EAST', 'VIEWING-WEST', 'VIEWING-EAST',
  'SMALL-ROOM', 'VAULT', 'DEPOSITORY', 'OFFICE'];
const LEDGES = ['LEDGE-1', 'LIBRARY', 'LEDGE-2', 'SAFE-ROOM', 'VAIR-1', 'VAIR-2', 'VAIR-3', 'VAIR-4'];
const MIST = ['DEAD-PALANTIR-1', 'DEAD-PALANTIR-2', 'DEAD-PALANTIR-3', 'DEAD-PALANTIR-4'];
/** Balloon supplies in one of these are already doing their job. */
const IN_PLACE = ['RECEPTACLE', 'HOLE', 'BRICK'];
/** What the demon will accept. */
const FEE = ['STATUETTE', 'CROWN', 'VIOLIN', 'PEARL', 'COIN', 'STAMP', 'RUBY', 'BILLS', 'PORTRAIT', 'GOLD-KEY'];

const flag = (s: WorldState, f: string) => !!s.gflags[f];
const inBank = (s: WorldState, obj: string) => taken(s, obj) && BANK.includes(roomOf(s, obj) ?? '');
const demonFreed = (s: WorldState) =>
  !!s.locs['GENIE'] || flag(s, 'GENIE-READY') || taken(s, 'WAND');
/** Empty-handed, go and fetch one more; otherwise hand over what you have. */
const nextFee = (s: WorldState): string[] =>
  (FEE.some((o) => inPlayer(s, o)) ? [] : FEE.filter((o) => roomOf(s, o)).slice(0, 1));

const TOPICS: HintTopic[] = [
  {
    id: 'mist', title: 'The rooms of mist', area: 'start',
    lead: 'You have died, but that need not be the end of it.',
    rooms: MIST,
    localOnly: true,
    done: (s) => !MIST.includes(s.here),
    hints: [
      'Something at the far end of the mist may be willing to send you back.',
      'Keep going WEST. You will be returned to the barrow, though not an unlimited number of times.',
    ],
  },
  {
    id: 'barrow', title: 'Setting out', area: 'start',
    lead: 'You will need your old lamp and sword, and there is no going back the way you came.',
    rooms: ['INSIDE-BARROW'],
    done: (s) => s.locs['LAMP'] !== 'INSIDE-BARROW',
    hints: [
      'Look around before you set off.',
      'TAKE SWORD, TAKE LAMP, then go SOUTH. TURN ON LAMP when it gets dark.',
    ],
  },
  {
    id: 'gazebo', title: 'The garden', area: 'garden',
    lead: 'Someone has left a tea table in the gazebo, at the north end of the garden. Nearly everything on it is useful.',
    rooms: ['GAZEBO-ROOM'],
    done: (s) => s.locs['TEAPOT'] !== 'GAZEBO-TABLE',
    hints: [
      'They will not miss a few things.',
      'Take the TEAPOT, PLACE MAT, LETTER OPENER, MATCHBOOK and NEWSPAPER.',
    ],
  },
  {
    id: 'water', title: 'Fetching water', area: 'well',
    lead: 'Past the riddle door there is a well that needs water, and the teapot can carry some.',
    rooms: ['DEEP-FORD'],
    bring: () => ['TEAPOT'],
    done: (s) => !!s.locs['WATER'] || seen(s, 'WELL-TOP'),
    hints: [
      'There is a stream running through this room.',
      'FILL TEAPOT WITH WATER.',
    ],
  },
  {
    id: 'riddle', title: 'The riddle', area: 'well',
    lead: 'Southeast of the Carousel Room a stone door will open for whoever answers its riddle.',
    rooms: ['RIDDLE-ROOM'],
    done: (s) => fset$(s, 'RIDDLE-DOOR', 'OPENBIT'),
    hints: [
      'Tall as a house and round as a cup, but nobody says it stands above the ground.',
      'What do you draw up, though not with a pencil and not with horses?',
      'It is a well. Type ANSWER WELL.',
    ],
  },
  {
    id: 'necklace', title: 'Past the riddle door', area: 'well',
    lead: 'There is a pearl necklace just beyond the riddle door.',
    rooms: ['PEARL-ROOM'],
    needs: (s) => fset$(s, 'RIDDLE-DOOR', 'OPENBIT'),
    after: ['riddle'],
    done: (s) => taken(s, 'PEARL'),
    hints: [
      'It is a treasure.',
      'TAKE NECKLACE.',
    ],
  },
  {
    id: 'well', title: 'The bucket', area: 'well',
    lead: 'You are looking for a way up the well beyond the Pearl Room.',
    rooms: ['WELL-BOTTOM'],
    bring: (s) => (s.locs['WATER'] === 'BUCKET' ? [] : ['TEAPOT']),
    needs: (s) => fset$(s, 'RIDDLE-DOOR', 'OPENBIT'),
    after: ['riddle'],
    done: (s) => seen(s, 'WELL-TOP'),
    hints: [
      'This is a well. The bucket goes up and down, but it needs a reason.',
      'What does a well bucket normally carry? Something from the tea table could bring you some.',
      'FILL TEAPOT WITH WATER at a stream (the Deep Ford, for example). Here, ENTER BUCKET, then POUR WATER IN BUCKET.',
    ],
  },
  {
    id: 'cakes', title: 'The tea party', area: 'tea',
    lead: 'East of the top of the well is a tea party with some very odd cakes. One of them leads to a hidden treasure: some rare candy.',
    rooms: ['TEA-ROOM', 'POSTS-ROOM', 'POOL-ROOM'],
    needs: (s) => seen(s, 'WELL-TOP'),
    after: ['well'],
    done: (s) => taken(s, 'CANDY') && s.here !== 'POSTS-ROOM' && s.here !== 'POOL-ROOM',
    hints: [
      'A certain young lady called Alice had an experience like this. The cakes do not all do the same thing, and some are fatal.',
      'The green cake is safe to eat here. The others have writing too small to read, unless you look through something that magnifies.',
      'Once you are small there is a pool in the way, and one of the cakes says "Evaporate". Another says "Enlarge", which is how you get back.',
      'TAKE RED CAKE, TAKE BLUE CAKE, EAT GREEN CAKE. Go EAST, THROW RED CAKE IN POOL, TAKE CANDY, go WEST, and EAT BLUE CAKE. Eat the blue one only in the Posts Room, and never open the flask.',
    ],
  },
  {
    id: 'robot', title: 'The robot and the machine', area: 'tea',
    lead: 'The Carousel Room can be stopped from a machine room east of the Low Room, but the machinery is deadly to touch. Deadly to you, that is.',
    rooms: ['MAGNET-ROOM', 'MACHINE-ROOM'],
    needs: (s) => seen(s, 'WELL-TOP'),
    after: ['well'],
    done: (s) => flag(s, 'CAROUSEL-FLIP-FLAG'),
    hints: [
      'The robot in the Low Room takes orders: speak to him by name, with a comma.',
      'He can go where you go and press things for you. The triangular button is the one that matters.',
      'In the Low Room: ROBOT, GO EAST. Follow him EAST, then ROBOT, PRESS THE TRIANGULAR BUTTON.',
    ],
  },
  {
    id: 'cage', title: 'The red sphere', area: 'tea',
    lead: 'South of the Machine Room there is a red crystal sphere, one of three you need. It is a trap, so bring the robot.',
    rooms: ['CAGE-ROOM', 'IN-CAGE'],
    needs: (s) => seen(s, 'WELL-TOP'),
    after: ['well'],
    done: (s) => taken(s, 'PALANTIR-1'),
    hints: [
      'It looks too easy, and it is. Do not come here alone.',
      'You will be trapped, and you are not strong enough to free yourself. Somebody made of metal is.',
      'In the Machine Room say ROBOT, GO SOUTH, and follow him SOUTH. TAKE RED SPHERE, then ROBOT, LIFT THE CAGE. Then TAKE RED SPHERE again.',
    ],
  },
  {
    id: 'well-down', title: 'Getting back down the well', area: 'tea',
    lead: 'You have finished up here, and the bucket is the only way back down.',
    rooms: ['WELL-TOP'],
    localOnly: true,
    ready: (s) => taken(s, 'PALANTIR-1') && flag(s, 'CAROUSEL-FLIP-FLAG'),
    done: (s) => s.here !== 'WELL-TOP',
    hints: [
      'The bucket went up when it was full. The water in it will not last for ever.',
      'ENTER BUCKET and WAIT. If it does not move, there is still water in it: wait in the Tea Room, which is lit, for up to a hundred turns, then try again.',
    ],
  },
  {
    id: 'violin', title: 'After the spinning stops', area: 'hub',
    lead: 'Something that was whirling around with the Carousel Room has come to rest in it.',
    rooms: ['CAROUSEL-ROOM'],
    needs: (s) => flag(s, 'CAROUSEL-FLIP-FLAG'),
    ready: (s) => flag(s, 'CAROUSEL-FLIP-FLAG'),
    after: ['robot'],
    done: (s) => taken(s, 'VIOLIN'),
    hints: [
      'There is a dented steel box here now.',
      'OPEN BOX, then TAKE VIOLIN.',
    ],
  },
  {
    id: 'tiny-door', title: 'The door with two keyholes', area: 'ravine',
    lead: 'Up from the Ledge in the Ravine is a locked door, with a blue crystal sphere behind it. You need that sphere.',
    rooms: ['TINY-ROOM', 'DREARY-ROOM'],
    bring: (s) => (flag(s, 'PUNLOCK-FLAG') ? [] : ['PLACE-MAT', 'LETTER-OPENER']),
    done: (s) => taken(s, 'PALANTIR-2'),
    hints: [
      'The key is closer than you think: it is in the lock, on the wrong side.',
      'It is an old trick. Push the key out, and have something under the door to catch it. The tea table had what you need.',
      'OPEN LID, PUT MAT UNDER DOOR, PUT OPENER IN KEYHOLE, TAKE MAT.',
      'Then TAKE KEY, TAKE OPENER, UNLOCK DOOR WITH KEY, OPEN DOOR, go NORTH, and TAKE BLUE SPHERE.',
    ],
  },
  {
    id: 'dragon', title: 'The dragon', area: 'dragon',
    lead: 'A dragon blocks the way to his lair, and a glacier blocks the way to the volcano. Each could be the answer to the other.',
    rooms: ['DRAGON-ROOM', 'STONE-BRIDGE', 'COOL-ROOM'],
    bring: () => ['SWORD'],
    ready: (s) => seen(s, 'DRAGON-ROOM'),
    done: (s) => flag(s, 'ICE-MELTED'),
    hints: [
      'Your sword will not hurt him, but it does get his attention. Do not overdo it.',
      'An annoyed dragon will follow you. He is proud, and has never seen a rival, or a mirror.',
      'Lead him to the Ice Room, annoying him just enough on the way to keep him interested.',
      'ATTACK DRAGON WITH SWORD, SOUTH, ATTACK DRAGON WITH SWORD, SOUTH, ATTACK DRAGON WITH SWORD, WEST.',
    ],
  },
  {
    id: 'ice', title: 'The glacier', area: 'dragon',
    lead: 'The glacier blocks the way west to the volcano.',
    rooms: ['GLACIER-ROOM'],
    localOnly: true,
    done: (s) => flag(s, 'ICE-MELTED'),
    hints: [
      'No match or lamp is going to melt that.',
      'You need an enormous flame. Something that lives nearby can breathe one.',
      'Annoy the dragon so that he follows you here: hit him with the sword once in his room, once on the Stone Bridge and once in the Cool Room, then come WEST.',
    ],
  },
  {
    id: 'princess', title: 'The dragon\'s prisoner', area: 'dragon',
    lead: 'North of the Dragon Room, the dragon was keeping a prisoner. She will reward you for rescuing her.',
    rooms: ['DRAGON-LAIR'],
    needs: (s) => flag(s, 'ICE-MELTED'),
    after: ['dragon'],
    done: (s) => flag(s, 'PRINCESS-AWAKE'),
    hints: [
      'She is in a trance. Wake her gently.',
      'KISS PRINCESS (opening the chest will wake her too). She will then walk to the gazebo in the garden: be there to meet her.',
    ],
  },
  {
    id: 'chest', title: 'The dragon\'s hoard', area: 'dragon',
    lead: 'The dragon kept his treasure in a chest in his lair.',
    rooms: ['DRAGON-LAIR'],
    needs: (s) => flag(s, 'ICE-MELTED'),
    after: ['dragon'],
    done: (s) => taken(s, 'STATUETTE'),
    hints: [
      'Dragons are known for collecting things.',
      'The hinges are rusty, not locked.',
      'OPEN CHEST, repeating it until it gives. Then TAKE STATUETTE.',
    ],
  },
  {
    id: 'gold-key', title: 'The princess and the unicorn', area: 'garden',
    lead: 'The princess is on her way to the gazebo in the garden. Be there when the unicorn comes for her, and she will give you a gold key.',
    rooms: ['GAZEBO-ROOM', 'GARDEN-NORTH'],
    needs: (s) => flag(s, 'PRINCESS-AWAKE'),
    ready: (s) => flag(s, 'PRINCESS-AWAKE'),
    after: ['princess'],
    done: (s) => taken(s, 'GOLD-KEY'),
    hints: [
      'All you have to do is be patient.',
      'WAIT here until the princess arrives and the unicorn appears.',
    ],
  },
  {
    id: 'portrait', title: 'The chairman\'s portrait', area: 'bank',
    lead: 'West of the Dragon Room is the Bank of Zork, and there is a valuable portrait in the Chairman\'s Office, south of the Depository.',
    rooms: ['OFFICE'],
    needs: (s) => flag(s, 'ICE-MELTED'),
    after: ['dragon'],
    done: (s) => taken(s, 'PORTRAIT'),
    hints: [
      'He will not miss it.',
      'TAKE PORTRAIT. The doors will not let you out with it, but the curtain in the Depository will.',
    ],
  },
  {
    id: 'bank', title: 'The bank vault', area: 'bank',
    lead: 'The bank\'s vault is full of money, but it has no door. The shimmering curtain in the Depository is the way in.',
    rooms: ['OFFICE', 'DEPOSITORY', 'SMALL-ROOM', 'VAULT'],
    needs: (s) => flag(s, 'ICE-MELTED'),
    after: ['dragon'],
    done: (s) => taken(s, 'BILLS'),
    hints: [
      'You can walk through the curtain. Where it takes you depends on how you last entered the Depository.',
      'Coming north from the Chairman\'s Office sets the curtain for a small room, and going through that room\'s south wall sets it for the vault.',
      'From the Chairman\'s Office: NORTH, WALK THROUGH CURTAIN, WALK THROUGH SOUTH WALL, WALK THROUGH CURTAIN. In the Vault, TAKE BILLS, then WALK THROUGH NORTH WALL. Do not linger in the vault.',
    ],
  },
  {
    id: 'bank-exit', title: 'Leaving the bank with the loot', area: 'bank',
    lead: 'The doors sound an alarm if you try to carry the bank\'s property out. The curtain does not.',
    rooms: ['DEPOSITORY', 'OFFICE', 'SMALL-ROOM', 'VAULT', 'TELLER-WEST', 'TELLER-EAST', 'VIEWING-WEST', 'VIEWING-EAST'],
    needs: (s) => inBank(s, 'BILLS') || inBank(s, 'PORTRAIT'),
    ready: (s) => inBank(s, 'BILLS') || inBank(s, 'PORTRAIT'),
    done: (s) => !inBank(s, 'BILLS') && !inBank(s, 'PORTRAIT'),
    hints: [
      'The curtain leads out of the bank if you have just come into the Depository from a teller\'s room.',
      'In the Depository, DROP BILLS and DROP PORTRAIT. Go WEST, then WEST again to come back in. TAKE BILLS, TAKE PORTRAIT, WALK THROUGH CURTAIN, and go SOUTH.',
    ],
  },
  {
    id: 'ruby', title: 'Beyond the melted ice', area: 'volcano',
    lead: 'The melted ice has opened a passage west of the Ice Room.',
    rooms: ['LAVA-ROOM'],
    needs: (s) => flag(s, 'ICE-MELTED'),
    after: ['dragon'],
    done: (s) => taken(s, 'RUBY'),
    hints: [
      'Something here gleams red, and it is not lava.',
      'TAKE RUBY.',
    ],
  },
  {
    id: 'balloon', title: 'The basket in the volcano', area: 'volcano',
    lead: 'At the bottom of the volcano is a basket with a large cloth bag: a balloon. There are treasures on the ledges high above.',
    rooms: ['VOLCANO-BOTTOM'],
    bring: (s) => ['MATCH', ...['NEWSPAPER', ...(taken(s, 'CROWN') ? [] : ['BRICK', 'FUSE'])].filter((o) => !IN_PLACE.includes(s.locs[o] ?? ''))],
    needs: (s) => flag(s, 'ICE-MELTED'),
    after: ['dragon'],
    done: (s) => (taken(s, 'COIN') && taken(s, 'STAMP') && taken(s, 'CROWN')) || !!s.locs['DEAD-BALLOON'],
    hints: [
      'Hot air rises. Burn something in the receptacle: old news would do. For the ledges above, bring the brick and the black string too.',
      'ENTER BASKET, OPEN RECEPTACLE, PUT NEWSPAPER IN RECEPTACLE, LIGHT MATCH, BURN NEWSPAPER. Then WAIT until you are near the small ledge.',
    ],
  },
  {
    id: 'ledge', title: 'The narrow ledge', area: 'volcano',
    lead: 'There is a gold coin on the narrow ledge, and a library beside it.',
    rooms: ['LEDGE-1', 'LIBRARY', 'VAIR-1', 'VAIR-2'],
    localOnly: true,
    done: (s) => taken(s, 'COIN') && taken(s, 'STAMP'),
    hints: [
      'Steer for the ledge as you float past, and do not let your transport leave without you.',
      'The braided wire on the basket can be tied to the hook on the ledge. And some books are worth opening.',
      'Beside the small ledge, go WEST, TIE WIRE TO HOOK, OUT, TAKE COIN. Then SOUTH, READ PURPLE BOOK, TAKE STAMP, NORTH.',
    ],
  },
  {
    id: 'safe', title: 'The rusty box', area: 'volcano',
    lead: 'Off the wide ledge is a dusty room with a crown sealed in a rusty box.',
    rooms: ['SAFE-ROOM', 'LEDGE-2', 'VAIR-3', 'VAIR-4'],
    localOnly: true,
    done: (s) => taken(s, 'CROWN'),
    hints: [
      'To land on the wide ledge, WAIT until you are beside it, go WEST, TIE WIRE TO HOOK, then OUT.',
      'The box needs more force, from a safe distance. The brick is an explosive, and the black string is its fuse.',
      'In the Dusty Room: PUT BRICK IN HOLE, PUT STRING IN BRICK, LIGHT MATCH, BURN STRING, and go NORTH at once. After the bang, go SOUTH, TAKE CROWN, NORTH, and leave in the balloon quickly: the ledge will not last.',
    ],
  },
  {
    id: 'balloon-down', title: 'Flying the balloon', area: 'volcano',
    lead: 'You are finished on this ledge, and the balloon is the way off it.',
    rooms: LEDGES,
    localOnly: true,
    done: (s) => !LEDGES.includes(s.here),
    hints: [
      'Fire lifts you. Less fire does the opposite.',
      'Untie before you leave. The lid of the receptacle controls the heat.',
      'ENTER BASKET, UNTIE WIRE, and WAIT to rise to the next ledge. To come down, CLOSE RECEPTACLE and WAIT, then OUT at the bottom. There is a second, wider ledge further up.',
    ],
  },
  {
    id: 'lizard', title: 'The lizard on the door', area: 'wizard',
    lead: 'The Wizard\'s own rooms are south of the Guarded Room, below the Cobwebby Corridor. The lizard on the door has to be dealt with, and the lock needs a gold key.',
    rooms: ['GUARDIAN-ROOM'],
    bring: (s) => (flag(s, 'GUARDIAN-FED') ? ['GOLD-KEY'] : ['CANDY', 'GOLD-KEY']),
    needs: (s) => taken(s, 'CANDY') && taken(s, 'GOLD-KEY'),
    after: ['cakes', 'gold-key'],
    done: (s) => seen(s, 'WIZARDS-WORKSHOP'),
    hints: [
      'You cannot beat it, but it does have an appetite.',
      'It would love candied grasshoppers. And the door still needs a delicate sort of key.',
      'GIVE CANDY TO LIZARD (the candy is at the tea party). Then UNLOCK DOOR WITH GOLD KEY (from the princess), OPEN DOOR, and go SOUTH.',
    ],
  },
  {
    id: 'aquarium', title: 'The aquarium', area: 'wizard',
    lead: 'The third crystal sphere is at the bottom of the Wizard\'s aquarium.',
    rooms: ['AQUARIUM-ROOM'],
    bring: (s) => (flag(s, 'AQUARIUM-BROKEN') ? [] : ['SWORD']),
    needs: (s) => seen(s, 'WIZARDS-WORKSHOP'),
    after: ['lizard'],
    done: (s) => taken(s, 'PALANTIR-3'),
    hints: [
      'Do not go in for a swim. The occupant should come out instead.',
      'Aquariums are made of glass.',
      'THROW SWORD AT AQUARIUM, then TAKE CLEAR SPHERE.',
    ],
  },
  {
    id: 'stands', title: 'The three stands', area: 'wizard',
    lead: 'The Wizard\'s workbench has three empty stands, just right for the three crystal spheres.',
    rooms: ['WORKBENCH-ROOM'],
    bring: (s) => ['PALANTIR-1', 'PALANTIR-2', 'PALANTIR-3'].filter((o) => !(s.locs[o] ?? '').startsWith('STAND-')),
    needs: (s) => seen(s, 'WIZARDS-WORKSHOP'),
    after: ['lizard', 'aquarium'],
    done: (s) => taken(s, 'PALANTIR-4'),
    hints: [
      'You may have seen things of about the right shape.',
      'There are three crystal spheres: one past the robot\'s machine room, one behind the door with two keyholes, one in the aquarium. Match the colours.',
      'PUT RED SPHERE IN RUBY STAND, PUT BLUE SPHERE IN SAPPHIRE STAND, PUT CLEAR SPHERE IN DIAMOND STAND. Then TAKE BLACK SPHERE.',
    ],
  },
  {
    id: 'pentagram', title: 'The pentagram', area: 'wizard',
    lead: 'The Wizard keeps a demon imprisoned. The black sphere, and the pentagram south of the workroom, will put him in your service.',
    rooms: ['PENTAGRAM-ROOM'],
    bring: () => ['PALANTIR-4'],
    needs: (s) => taken(s, 'PALANTIR-4'),
    after: ['stands'],
    done: demonFreed,
    hints: [
      'Something has to go in the middle of the pentagram.',
      'PUT BLACK SPHERE ON PENTAGRAM.',
    ],
  },
  {
    id: 'demon-fee', title: 'The demon\'s fee', area: 'wizard',
    lead: 'The demon will do you one favour, for a fee of ten treasures.',
    rooms: ['PENTAGRAM-ROOM'],
    bring: nextFee,
    needs: (s) => !!s.locs['GENIE'],
    ready: (s) => !!s.locs['GENIE'],
    after: ['pentagram'],
    done: (s) => flag(s, 'GENIE-READY') || taken(s, 'WAND'),
    hints: [
      'This is what your treasures were for.',
      'GIVE each of these TO DEMON: statuette, crown, violin, necklace, coin, stamp, ruby, bills, portrait and gold key. You may need several trips.',
    ],
  },
  {
    id: 'demon-wish', title: 'One favour', area: 'wizard',
    lead: 'The demon\'s fee is paid, and he owes you one favour.',
    rooms: ['PENTAGRAM-ROOM'],
    needs: (s) => flag(s, 'GENIE-READY'),
    ready: (s) => flag(s, 'GENIE-READY'),
    after: ['demon-fee'],
    done: (s) => taken(s, 'WAND'),
    hints: [
      'You get one service, so choose what you could use again and again.',
      'What gives the Wizard his power?',
      'Type DEMON, GIVE ME THE WAND. Then TAKE WAND.',
    ],
  },
  {
    id: 'menhir', title: 'The menhir', area: 'end',
    lead: 'South of the Carousel Room a huge standing stone blocks a passage. With the Wizard\'s wand you can move it.',
    rooms: ['MENHIR-ROOM', 'KENNEL'],
    bring: (s) => (flag(s, 'MENHIR-POSITION') ? [] : ['WAND']),
    needs: (s) => taken(s, 'WAND'),
    after: ['demon-wish'],
    done: (s) => taken(s, 'COLLAR'),
    hints: [
      'It weighs tons, and it has a letter on it. You know someone who is fond of that letter.',
      'You need the Wizard\'s magic, not muscle. Which of his spells would make a heavy thing light?',
      'With the Wizard\'s wand: WAVE WAND AT MENHIR, then INCANT FLOAT. Go SOUTHWEST at once, TAKE COLLAR, and go NORTHEAST before it settles.',
    ],
  },
  {
    id: 'diamond', title: 'The oddly-angled rooms', area: 'end',
    lead: 'Below the stairway south of the menhir are the oddly-angled rooms. They hide the way down to the crypt.',
    rooms: ['DIAMOND-5', ...DIAMOND.filter((r) => r !== 'DIAMOND-5')],
    needs: (s) => taken(s, 'COLLAR'),
    after: ['menhir'],
    done: (s) => flag(s, 'DIAMOND-SOLVE'),
    hints: [
      'These rooms are laid out in a shape that Babe Flathead would have recognised. His club is lying around somewhere.',
      'It is a baseball diamond. Run the bases in order, and watch the little window in the floor: it glows brighter as you make progress.',
      'Wander until the window is flickering dimly. Then go SOUTHEAST, NORTHEAST, NORTHWEST, SOUTHWEST. Any wrong turn means starting again. When you hear a rusty squeal, go to the middle room and then DOWN.',
    ],
  },
  {
    id: 'cerberus', title: 'The three-headed dog', area: 'end',
    lead: 'Below the oddly-angled rooms, a three-headed dog guards the way to the crypt.',
    rooms: ['CERBERUS-ROOM'],
    bring: () => ['COLLAR'],
    needs: (s) => flag(s, 'DIAMOND-SOLVE'),
    after: ['diamond'],
    done: (s) => flag(s, 'CERBERUS-LEASHED'),
    hints: [
      'Three heads or not, it is still a dog.',
      'It wants to belong to somebody. There is something its size in a kennel, behind a very large stone.',
      'Fetch the collar from under the menhir, then PUT COLLAR ON DOG. Do not take it off again.',
    ],
  },
  {
    id: 'crypt', title: 'The crypt', area: 'end',
    lead: 'The way out of the Wizard\'s realm is hidden in the crypt.',
    rooms: ['CRYPT-ANTEROOM', 'CRYPT-ROOM'],
    needs: (s) => flag(s, 'CERBERUS-LEASHED'),
    after: ['cerberus'],
    done: (s) => s.won,
    hints: [
      'Not everything is easier to see with a light.',
      'Inside the crypt, try being brave.',
      'OPEN CRYPT DOOR, go SOUTH, and TURN OFF LAMP. Then OPEN SECRET DOOR and go SOUTH.',
    ],
  },
];

export const ZORK2_HINTS: HintBook = {
  topics: TOPICS,
  avoid: (s, room) =>
    ['IN-AQUARIUM', 'IN-CAGE', 'ZORK3', 'POSTS-ROOM', 'POOL-ROOM'].includes(room)
    || (room.startsWith('DIAMOND-') && room !== 'DIAMOND-5')
    || (room === 'DIAMOND-5' && !flag(s, 'DIAMOND-SOLVE')),
  roomNote: (s, room) => {
    if (room === 'CAROUSEL-ROOM' && !flag(s, 'CAROUSEL-FLIP-FLAG')) {
      return 'The Carousel Room is spinning, so you may come out somewhere else. Just go back in and try again.';
    }
    if (room === 'MAGNET-ROOM' && flag(s, 'CAROUSEL-FLIP-FLAG')) {
      return 'In the Low Room you cannot tell which way you are going. If you come out in the wrong place, go back and try again.';
    }
    return null;
  },
  shortcuts: [
    { from: 'MAGNET-ROOM', to: 'MACHINE-ROOM', via: () => ['east'] },
    { from: 'MAGNET-ROOM', to: 'TEA-ROOM', via: () => ['southeast'] },
    {
      from: 'WELL-BOTTOM', to: 'WELL-TOP',
      via: (s) => (s.locs['BUCKET'] === 'WELL-BOTTOM' && s.locs['WATER'] === 'TEAPOT' && inPlayer(s, 'TEAPOT')
        ? ['enter bucket', 'pour water in bucket', 'out'] : null),
    },
    {
      from: 'WELL-TOP', to: 'WELL-BOTTOM',
      via: (s) => (s.locs['BUCKET'] === 'WELL-TOP' ? ['enter bucket', 'wait', 'out'] : null),
      note: 'The bucket only goes down once the water in it has dried up, which can take a hundred turns. Wait for that in the Tea Room, which is lit.',
    },
    {
      from: 'DEPOSITORY', to: 'TELLER-WEST',
      via: (s) => (inPlayer(s, 'BILLS') || inPlayer(s, 'PORTRAIT') ? null : ['west']),
    },
    {
      from: 'DEPOSITORY', to: 'TELLER-EAST',
      via: (s) => (inPlayer(s, 'BILLS') || inPlayer(s, 'PORTRAIT') ? null : ['east']),
    },
    {
      from: 'TINY-ROOM', to: 'DREARY-ROOM',
      via: (s) => (flag(s, 'PUNLOCK-FLAG') && !fset$(s, 'PDOOR', 'OPENBIT') ? ['open door', 'north'] : null),
    },
    {
      from: 'GUARDIAN-ROOM', to: 'WIZARDS-WORKSHOP',
      via: (s) => (flag(s, 'WIZ-DOOR-FLAG') && flag(s, 'GUARDIAN-FED') && !fset$(s, 'WIZ-DOOR', 'OPENBIT')
        ? ['open door', 'south'] : null),
    },
    {
      from: 'CRYPT-ANTEROOM', to: 'CRYPT-ROOM',
      via: (s) => (fset$(s, 'CRYPT-DOOR', 'OPENBIT') ? null : ['open crypt door', 'south']),
    },
  ],
  fallback: [
    'Keep every treasure you find: there is no trophy case here, but somebody will want them later. The Carousel Room is the hub that leads everywhere.',
    'Work through these in turn: the riddle door and the well, the tea party, the robot, the dragon and his prisoner, the bank, the volcano, and finally the Wizard\'s own rooms.',
    'You need three crystal spheres for the Wizard\'s workbench, ten treasures for the demon, his wand for the menhir, and the collar beneath it for the dog that guards the crypt.',
  ],
};
