// World content: villagers, quests, items, zones, landmarks and item spawns.
// Everything here is original. Coordinates are metres on the X/Z plane; the
// village plaza (Christmas tree) is the origin and -Z is north.
import type { Item, Landmark, Quest, Spawn, Villager, World, Zone } from "../types/world.types.js";
import { mulberry32 } from "../utils/random.js";
import { city } from "./city.seed.js";

const facing = (x: number, z: number, tx = 0, tz = 0) => Math.atan2(tx - x, tz - z);

/** A point `dist` metres from (x, z) toward the plaza. */
function inFrontOf(x: number, z: number, dist: number) {
  const len = Math.hypot(x, z) || 1;
  return { x: x - (x / len) * dist, z: z - (z / len) * dist };
}

// ---------------------------------------------------------------- landmarks
// Stalls are deliberately off-grid: a market grows, it is not laid out with a ruler.
const STATIONS = [
  { id: "ST-CARPENTRY", name: "Carpentry Bench", x: -21.5, z: -12.6, variant: "carpentry", skew: 0.18 },
  { id: "ST-PAINT", name: "Paint Pavilion", x: 19.2, z: -15.4, variant: "paint", skew: -0.12 },
  { id: "ST-WRAPPING", name: "Wrapping Tent", x: -18.6, z: 15.6, variant: "wrapping", skew: -0.2 },
  { id: "ST-CANDY", name: "Candy Kitchen", x: 22.4, z: 12.2, variant: "candy", skew: 0.1 },
] as const;

// [x, z, roof colour, turn away from the plaza (rad), size]
const COTTAGE_SPOTS: Array<[number, number, string, number, number]> = [
  [-46, 4, "#b5452f", 0.15, 1.05],
  [-31, 39, "#2f6b4f", -0.22, 0.92],
  [7, 47, "#3f5a9c", 0.08, 1.08],
  [35, 39, "#8a3b6e", -0.12, 0.95],
  [56, -23, "#b5452f", 0.25, 1.0],
  [31, -53, "#2f6b4f", -0.05, 1.06],
  [-28, -55, "#3f5a9c", 0.18, 0.9],
  // the outer ring: each spot is clear of the roads (>= 12 m), the lake, the runway and
  // every other building (>= 17 m), on ground flat enough to walk in at the door
  [-58, -10, "#8a3b6e", -0.18, 0.96],
  [-50, 22, "#b5452f", 0.2, 1.02],
  [-48, -48, "#2f6b4f", 0.1, 0.94],
  [-14, 47, "#8a3b6e", 0.15, 0.98],
  [22, -38, "#2f6b4f", -0.2, 1.04],
  [48, 27, "#3f5a9c", 0.12, 0.92],
  [44, -40, "#b5452f", -0.15, 1.0],
  [14, -66, "#8a3b6e", 0.22, 0.97],
];

export const landmarks: Landmark[] = [
  {
    landmark_id: "L-WORKSHOP",
    type: "workshop",
    name: "Grand Toy Workshop",
    x: 0,
    z: -40,
    rotation: 0,
    collider: { shape: "box", width: 26, depth: 16 },
  },
  {
    landmark_id: "L-TREE",
    type: "christmas-tree",
    name: "Plaza Tree",
    x: 0,
    z: 0,
    rotation: 0,
    collider: { shape: "circle", radius: 4.8 },
  },
  ...STATIONS.map<Landmark>((s) => ({
    landmark_id: s.id,
    type: "station",
    name: s.name,
    x: s.x,
    z: s.z,
    rotation: facing(s.x, s.z) + s.skew,
    collider: { shape: "box", width: 6, depth: 3 },
    variant: s.variant,
  })),
  {
    landmark_id: "L-CLAUS-COTTAGE",
    type: "cottage",
    name: "Claus Cottage",
    x: -40,
    z: -24,
    rotation: facing(-40, -24),
    collider: { shape: "box", width: 11, depth: 9 },
    variant: "#a8322a",
    size: 1.35,
  },
  ...COTTAGE_SPOTS.map<Landmark>(([x, z, roof, turn, size], i) => ({
    landmark_id: `L-COTTAGE-${i + 1}`,
    type: "cottage",
    name: "Elf Cottage",
    x,
    z,
    rotation: facing(x, z) + turn,
    collider: { shape: "box", width: 8 * size, depth: 7 * size },
    variant: roof,
    size,
  })),
  {
    landmark_id: "L-STABLE",
    type: "stable",
    name: "Reindeer Stable",
    x: 54,
    z: 6,
    rotation: facing(54, 6),
    collider: { shape: "box", width: 16, depth: 9 },
  },
  {
    landmark_id: "L-SLEIGH",
    type: "sleigh",
    name: "The Sleigh",
    // parked at the west end of the runway (see game/src/utils/runway.ts), facing down it
    x: 72,
    z: -4,
    rotation: Math.PI / 2,
    collider: { shape: "box", width: 3.2, depth: 6.4 },
  },
  {
    landmark_id: "L-LAKE",
    type: "frozen-lake",
    name: "Glimmer Lake",
    x: -70,
    z: 50,
    rotation: 0,
    collider: { shape: "none" },
    size: 24,
  },
  {
    landmark_id: "L-LUMBER",
    type: "lumber-camp",
    name: "Lumber Camp",
    x: -30,
    z: -112,
    rotation: 0.4,
    collider: { shape: "box", width: 9, depth: 6 },
  },
  {
    landmark_id: "L-ICE-CAVE",
    type: "ice-cave",
    name: "Ice Cave",
    x: -128,
    z: 118,
    rotation: facing(-128, 118),
    collider: { shape: "circle", radius: 7 },
    size: 1,
  },
  {
    landmark_id: "L-OVERLOOK",
    type: "signpost",
    name: "North Overlook",
    x: 8,
    z: -146,
    rotation: 0,
    collider: { shape: "circle", radius: 0.6 },
  },
  {
    landmark_id: "L-SIGN-PLAZA",
    type: "signpost",
    name: "Village Signpost",
    x: 9,
    z: 26,
    rotation: Math.PI,
    collider: { shape: "circle", radius: 0.6 },
  },
];

// -------------------------------------------------------------------- zones
export const zones: Zone[] = [
  { zone_id: "Z-PINES", name: "Whispering Pines (east)", center: { x: 100, z: -40 }, radius: 28 },
  { zone_id: "Z-LUMBER", name: "Lumber Camp (far north)", center: { x: -30, z: -108 }, radius: 18 },
  { zone_id: "Z-LAKE", name: "Glimmer Lake (west)", center: { x: -70, z: 50 }, radius: 22 },
  { zone_id: "Z-HILLS", name: "Ribbon Hills (south-east)", center: { x: 78, z: 96 }, radius: 32 },
  { zone_id: "Z-GROVE", name: "Peppermint Grove (north-west)", center: { x: -112, z: -52 }, radius: 22 },
  { zone_id: "Z-CARROTS", name: "the far corners of the valley", center: { x: 0, z: 0 }, radius: 150 },
];

// -------------------------------------------------------------------- items
export const items: Item[] = [
  { item_id: "I-GEAR", name: "Brass Gear", color: "#d8a83c", shape: "gear" },
  { item_id: "I-LOG", name: "Pine Log", color: "#8a5a34", shape: "log" },
  { item_id: "I-PAINT", name: "Paint Pot", color: "#3c7fd8", shape: "paint" },
  { item_id: "I-RIBBON", name: "Ribbon Spool", color: "#d83c6a", shape: "ribbon" },
  { item_id: "I-MINT", name: "Peppermint Sprig", color: "#5ed1a0", shape: "mint" },
  { item_id: "I-CARROT", name: "Golden Carrot", color: "#ffb52e", shape: "carrot" },
];

// ------------------------------------------------------------------- quests
export const quests: Quest[] = [
  {
    quest_id: "Q-TRAIN",
    giver_id: "V-TINSEL",
    title: "Gears for the Clockwork Train",
    summary: "Bring 5 Brass Gears to Tinsel at the Grand Toy Workshop.",
    item_id: "I-GEAR",
    required: 5,
    zone_id: "Z-PINES",
    reward_toy: "Clockwork Trains",
    reward_gifts: 4,
    dialogue: {
      offer:
        "Santa! The clockwork trains are stuck at the station, so to speak. A crate of brass gears tumbled off the cart somewhere in the Whispering Pines, east of here. Could you fetch five?",
      active: "Five gears, east in the Whispering Pines. They shine when the light catches them.",
      ready: "Is that the jingle of brass in your pocket? Hand them over, quick!",
      complete: "Tick, tock, toot-toot! Four clockwork trains, wound and ready for the sack.",
      after: "Listen to them go round the workshop. Best batch this century.",
    },
  },
  {
    quest_id: "Q-HORSE",
    giver_id: "V-BRAMBLE",
    title: "Logs for the Rocking Horses",
    summary: "Bring 4 Pine Logs from the Lumber Camp to Bramble at the Carpentry Bench.",
    item_id: "I-LOG",
    required: 4,
    zone_id: "Z-LUMBER",
    reward_toy: "Rocking Horses",
    reward_gifts: 4,
    dialogue: {
      offer:
        "My saw is sharp and my bench is empty. The Lumber Camp up north has fallen pine, already cut. Bring me four logs and I will carve you rocking horses.",
      active: "North past the workshop, keep going until the trees get tall. Four logs.",
      ready: "That is good straight pine. Stand back, sawdust incoming.",
      complete: "Four rocking horses, sanded smooth. Not a splinter on them.",
      after: "Leftover offcuts make fine spinning tops. Nothing goes to waste here.",
    },
  },
  {
    quest_id: "Q-BLOCKS",
    giver_id: "V-JUNIPER",
    title: "Colour for the Building Blocks",
    summary: "Recover 3 Paint Pots that slid across Glimmer Lake and bring them to Juniper.",
    item_id: "I-PAINT",
    required: 3,
    zone_id: "Z-LAKE",
    reward_toy: "Painted Block Sets",
    reward_gifts: 3,
    dialogue: {
      offer:
        "I took a shortcut over Glimmer Lake with my paint sled and, well, the paint kept going. Three pots are out there on the ice, west of the village. Careful, it is slippery!",
      active: "West, on Glimmer Lake. Mind your footing, the ice does not forgive.",
      ready: "My blues! My reds! You found them!",
      complete: "Three sets of building blocks, every letter a different colour.",
      after: "I painted a tiny Santa on one block. Do not tell anyone.",
    },
  },
  {
    quest_id: "Q-WRAP",
    giver_id: "V-PIP",
    title: "Ribbons on the Wind",
    summary: "Gather 6 Ribbon Spools scattered across the Ribbon Hills for Pip.",
    item_id: "I-RIBBON",
    required: 6,
    zone_id: "Z-HILLS",
    reward_toy: "Wrapped Surprise Boxes",
    reward_gifts: 5,
    dialogue: {
      offer:
        "A gust took my whole ribbon basket! The spools rolled off toward the hills south-east of the village. Six would get me wrapping again.",
      active: "South-east, up in the Ribbon Hills. Look for flashes of pink on the snow.",
      ready: "Ribbons! Oh, they are only a little bit snowy.",
      complete: "Five surprise boxes, each with a bow you could hang a sleigh bell on.",
      after: "I tie a double knot now. Lesson learned.",
    },
  },
  {
    quest_id: "Q-CANDY",
    giver_id: "V-CLOVE",
    title: "Mint for the Candy Kitchen",
    summary: "Pick 4 Peppermint Sprigs in the Peppermint Grove for Clove.",
    item_id: "I-MINT",
    required: 4,
    zone_id: "Z-GROVE",
    reward_toy: "Candy Tins",
    reward_gifts: 4,
    dialogue: {
      offer:
        "The candy pot is bubbling but I am out of fresh peppermint. It grows under the striped trees in the Peppermint Grove, north-west. Four sprigs, please!",
      active: "North-west, past Claus Cottage. You will smell the grove before you see it.",
      ready: "Oh, that smell. That is the good stuff.",
      complete: "Four tins of peppermint swirls. I may have eaten a fifth.",
      after: "Want to lick the spoon? No? More for me.",
    },
  },
  {
    quest_id: "Q-CARROTS",
    giver_id: "V-COMET",
    title: "Fuel for the Flight",
    summary: "Find 3 Golden Carrots hidden at the edges of the valley for Comet.",
    item_id: "I-CARROT",
    required: 3,
    zone_id: "Z-CARROTS",
    reward_toy: "Sleigh Lanterns",
    reward_gifts: 3,
    dialogue: {
      offer:
        "Snort. The team cannot fly a full night on hay. There are three golden carrots: one by the Ice Cave in the far south-west, one at the North Overlook, and one on top of the tallest hill in the south-east.",
      active: "Ice Cave, North Overlook, the tallest south-eastern summit. Three carrots.",
      ready: "Crunch. Crunch. Oh, I feel ready to pull the moon.",
      complete: "The team is fed and the lanterns are lit. The sleigh glows.",
      after: "When the sack is full, come back to the sleigh and we fly.",
    },
  },
];

// ---------------------------------------------------------------- villagers
const station = (id: string) => STATIONS.find((s) => s.id === id)!;
const atStation = (id: string) => inFrontOf(station(id).x, station(id).z, 2.3);

export const villagers: Villager[] = [
  {
    villager_id: "V-TINSEL",
    name: "Tinsel",
    kind: "elf",
    title: "Head Toymaker",
    color: "#2f8a4c",
    home: { x: 0, z: -28 },
    wander_radius: 4,
    station_id: null,
    quest_id: "Q-TRAIN",
    greeting: "Ho there, Santa! Twenty-three gifts to go before the Rush, and every one matters.",
    lines: [
      "I have been the head toymaker for four hundred years. I still lose my glasses daily.",
      "Each finished toy goes straight into your sack. Fill it, then find Comet at the sleigh.",
      "If you get lost, the Christmas tree in the plaza can be seen from almost anywhere.",
    ],
  },
  {
    villager_id: "V-BRAMBLE",
    name: "Bramble",
    kind: "elf",
    title: "Carpenter",
    color: "#3d5a80",
    home: atStation("ST-CARPENTRY"),
    wander_radius: 0,
    station_id: "ST-CARPENTRY",
    quest_id: "Q-HORSE",
    greeting: "Measure twice, cut once, Santa.",
    lines: [
      "Pine for horses, birch for puzzles, spruce for nothing, spruce is rude.",
      "Fennel runs the Lumber Camp. Tell them I said hello. Loudly. They are a little deaf from the saw.",
    ],
  },
  {
    villager_id: "V-JUNIPER",
    name: "Juniper",
    kind: "elf",
    title: "Painter",
    color: "#3c6fd8",
    home: atStation("ST-PAINT"),
    wander_radius: 0,
    station_id: "ST-PAINT",
    quest_id: "Q-BLOCKS",
    greeting: "Santa! Hold still, your coat is the perfect red. I need it as a reference.",
    lines: ["Sleet skates on the lake every evening. Show-off.", "Glitter is not a colour, but do not tell the wrapping tent."],
  },
  {
    villager_id: "V-PIP",
    name: "Pip",
    kind: "elf",
    title: "Gift Wrapper",
    color: "#c23b67",
    home: atStation("ST-WRAPPING"),
    wander_radius: 0,
    station_id: "ST-WRAPPING",
    quest_id: "Q-WRAP",
    greeting: "Fold, crease, tape, bow. Fold, crease, tape, bow. Oh! Hi Santa!",
    lines: [
      "I can wrap a bicycle in eleven seconds. A cat, never again.",
      "The hills look soft, but they are steep. Use a running start.",
    ],
  },
  {
    villager_id: "V-CLOVE",
    name: "Clove",
    kind: "elf",
    title: "Candy Cook",
    color: "#d8573c",
    home: atStation("ST-CANDY"),
    wander_radius: 0,
    station_id: "ST-CANDY",
    quest_id: "Q-CANDY",
    greeting: "Careful, the sugar is at hard-crack stage. So am I.",
    lines: [
      "Mrs. Claus taught me everything. Except patience. Nobody can teach that.",
      "The candy canes in the grove are real trees. Do not lick them.",
    ],
  },
  {
    villager_id: "V-COMET",
    name: "Comet",
    kind: "reindeer",
    title: "Lead Reindeer",
    color: "#8b5a3c",
    home: { x: 70, z: 8 },
    wander_radius: 3,
    station_id: null,
    quest_id: "Q-CARROTS",
    greeting: "Snort. Evening, boss.",
    lines: [
      "The others are napping in the stable. I stay up to guard the sleigh.",
      "Shift makes you run. Space makes you hop. I make you fly, later.",
    ],
  },
  {
    villager_id: "V-MRS-CLAUS",
    name: "Mrs. Claus",
    kind: "mrs-claus",
    title: "Keeper of the Village",
    color: "#a8322a",
    home: { x: -32, z: -17 },
    wander_radius: 5,
    station_id: null,
    quest_id: null,
    greeting: "There you are, dear. The elves have been asking for you all evening.",
    lines: [
      "Every elf with a problem has a toy waiting to be made. Talk to them; the ones who need help will tell you.",
      "Frost the snowman by the plaza tree knows where everything in the valley lies.",
      "Take a lap on the lake if you need a break. You have earned it.",
      "Your map in the corner shows the elves, and anything you are looking for.",
    ],
  },
  {
    villager_id: "V-FROST",
    name: "Frost",
    kind: "snowman",
    title: "Plaza Snowman",
    color: "#ffffff",
    home: { x: 6.5, z: 5.5 },
    wander_radius: 0,
    station_id: null,
    quest_id: null,
    greeting: "I have stood here since the first snow. I see everything. Ask away.",
    lines: [
      "North of the workshop is the Lumber Camp. Further still, the North Overlook.",
      "West lies Glimmer Lake. Beyond it, far south-west, the Ice Cave.",
      "North-west, the Peppermint Grove. East, the Whispering Pines.",
      "South-east, the Ribbon Hills rise up to the tallest peak in the valley.",
    ],
  },
  {
    villager_id: "V-SPROCKET",
    name: "Sprocket",
    kind: "elf",
    title: "Apprentice",
    color: "#4f8a2f",
    home: { x: 0, z: 12 },
    wander_radius: 20,
    station_id: null,
    quest_id: null,
    greeting: "Santa! I am on an important errand. I forget which.",
    lines: [
      "Tinsel says I will be a toymaker someday. Someday soon? Someday.",
      "Did you know elves can hear snowflakes land? Shh. There. One.",
    ],
  },
  {
    villager_id: "V-HOLLY",
    name: "Holly",
    kind: "elf",
    title: "Lamplighter",
    color: "#2f7a8a",
    home: { x: 14, z: -24 },
    wander_radius: 16,
    station_id: null,
    quest_id: null,
    greeting: "Evening, Santa. Every lamp is lit, as promised.",
    lines: ["The lamps follow the paths. Follow the lamps and you will always find your way home."],
  },
  {
    villager_id: "V-NUTMEG",
    name: "Nutmeg",
    kind: "elf",
    title: "Cocoa Runner",
    color: "#8a6a2f",
    home: { x: -12, z: 26 },
    wander_radius: 18,
    station_id: null,
    quest_id: null,
    greeting: "Cocoa? No? More for the workshop then!",
    lines: ["Third cup tonight. I am vibrating at a frequency only reindeer can hear."],
  },
  {
    villager_id: "V-FENNEL",
    name: "Fennel",
    kind: "elf",
    title: "Lumber Boss",
    color: "#5a6b2f",
    home: { x: -22, z: -104 },
    wander_radius: 6,
    station_id: null,
    quest_id: null,
    greeting: "WHAT? Oh, Santa! Sorry, the saw. WELCOME TO THE CAMP.",
    lines: ["THE CUT LOGS ARE LYING ABOUT. TAKE WHAT YOU NEED.", "BRAMBLE SAYS HELLO? TELL BRAMBLE I SAID WHAT."],
  },
  {
    villager_id: "V-SLEET",
    name: "Sleet",
    kind: "elf",
    title: "Ice Skater",
    color: "#6a4fc2",
    home: { x: -70, z: 50 },
    wander_radius: 15,
    station_id: null,
    quest_id: null,
    greeting: "Watch this spin! ... Okay, I fell. Do not watch that.",
    lines: [
      "On ice you keep sliding after you stop pushing. Steer early.",
      "Paint pots slid all the way out here. Some are still on the ice.",
    ],
  },
];

// ------------------------------------------------------------------- spawns
const LANDMARK_KEEP_OUT = 3;

function blocked(x: number, z: number): boolean {
  return landmarks.some((l) => {
    const r =
      l.collider.shape === "circle"
        ? l.collider.radius
        : l.collider.shape === "box"
          ? Math.hypot(l.collider.width, l.collider.depth) / 2
          : 0;
    return r > 0 && Math.hypot(x - l.x, z - l.z) < r + LANDMARK_KEEP_OUT;
  });
}

function scatter(itemId: string, zoneId: string, count: number, seed: number): Spawn[] {
  const zone = zones.find((z) => z.zone_id === zoneId)!;
  const rand = mulberry32(seed);
  const out: Spawn[] = [];
  let guard = 0;
  while (out.length < count && guard++ < 500) {
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(rand()) * zone.radius;
    const x = Math.round((zone.center.x + Math.cos(a) * r) * 10) / 10;
    const z = Math.round((zone.center.z + Math.sin(a) * r) * 10) / 10;
    if (blocked(x, z)) continue;
    if (out.some((s) => Math.hypot(s.x - x, s.z - z) < 4)) continue;
    out.push({ spawn_id: `SP-${itemId.slice(2)}-${out.length + 1}`, item_id: itemId, x, z });
  }
  return out;
}

const SPARE = 2; // extra spawns per quest so the hunt never dead-ends

export const spawns: Spawn[] = [
  ...scatter("I-GEAR", "Z-PINES", 5 + SPARE, 11),
  ...scatter("I-LOG", "Z-LUMBER", 4 + SPARE, 23),
  ...scatter("I-PAINT", "Z-LAKE", 3 + SPARE, 37),
  ...scatter("I-RIBBON", "Z-HILLS", 6 + SPARE, 41),
  ...scatter("I-MINT", "Z-GROVE", 4 + SPARE, 53),
  { spawn_id: "SP-CARROT-1", item_id: "I-CARROT", x: -119, z: 108 },
  { spawn_id: "SP-CARROT-2", item_id: "I-CARROT", x: 4, z: -142 },
  { spawn_id: "SP-CARROT-3", item_id: "I-CARROT", x: 118, z: 118 },
];

export const world: World = {
  name: "Evergleam Village",
  bounds: 172,
  bounds_east: 600,
  gifts_goal: quests.reduce((sum, q) => sum + q.reward_gifts, 0),
  villagers,
  items,
  zones,
  quests,
  spawns,
  landmarks,
  city,
};
