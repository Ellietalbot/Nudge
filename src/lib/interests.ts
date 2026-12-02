// What the child has been curious about lately, worked out on the device from
// the words in their saved explorations (nothing is sent anywhere), plus
// ideas a grown-up can try with them to keep it going.

export type Suggestion = { title: string; idea: string };
export type Interest = { topic: string; suggestions: Suggestion[] };

type Topic = Interest & { words: string[] };

const TOPICS: Topic[] = [
  {
    topic: "bugs and creepy-crawlies",
    words: ["bug", "ant", "bee", "spider", "worm", "beetle", "butterfly", "caterpillar", "snail", "insect", "ladybug", "ladybird", "moth", "slug", "web"],
    suggestions: [
      { title: "Bug hunt", idea: "Flip a log or rock together and count what lives underneath. Put it back gently after." },
      { title: "Worm hotel", idea: "Layer soil and sand in a clear jar, add a few worms and leaves, and check the tunnels each day." },
      { title: "Draw a bug", idea: "Pick one bug, look closely with a magnifying glass, and draw every leg and spot you can see." },
    ],
  },
  {
    topic: "plants and trees",
    words: ["plant", "tree", "leaf", "leaves", "flower", "seed", "grass", "mushroom", "moss", "pinecone", "acorn", "bark", "root", "petal", "garden"],
    suggestions: [
      { title: "Grow a bean", idea: "Put a bean on a damp paper towel in a clear bag by the window and watch for roots." },
      { title: "Leaf rubbings", idea: "Put leaves under paper and rub with a crayon. Compare the vein patterns." },
      { title: "Adopt a tree", idea: "Pick one tree nearby and take a photo of it every week to see how it changes." },
    ],
  },
  {
    topic: "animals",
    words: ["dog", "cat", "bird", "squirrel", "fish", "frog", "duck", "rabbit", "bunny", "deer", "animal", "pet", "horse", "cow", "chicken", "owl", "feather", "nest"],
    suggestions: [
      { title: "Bird watch", idea: "Sit by a window for ten minutes and tally every bird you see. Try again at a different time of day." },
      { title: "Track detective", idea: "Look for paw prints in mud or snow and guess who made them." },
      { title: "Pet scientist", idea: "Watch a pet for a few minutes and write down everything it does. What patterns do you notice?" },
    ],
  },
  {
    topic: "weather and the sky",
    words: ["rain", "cloud", "snow", "wind", "rainbow", "storm", "thunder", "lightning", "weather", "sky", "fog", "hail", "puddle", "sunny"],
    suggestions: [
      { title: "Rain gauge", idea: "Leave a straight-sided jar outside and mark the water level after each rain." },
      { title: "Cloud spotting", idea: "Lie on the grass and name cloud shapes. Do they move fast or slow today?" },
      { title: "Wind check", idea: "Hang a ribbon outside and check which way it blows each morning." },
    ],
  },
  {
    topic: "space and the stars",
    words: ["moon", "star", "planet", "space", "rocket", "astronaut", "mars", "sun", "sunset", "sunrise", "night", "galaxy", "comet"],
    suggestions: [
      { title: "Moon diary", idea: "Look at the moon each night for a week and draw its shape. What's changing?" },
      { title: "Shadow clock", idea: "Mark a stick's shadow on the ground every hour on a sunny day." },
      { title: "Star count", idea: "Count the stars you can see from your porch, then from somewhere darker." },
    ],
  },
  {
    topic: "water and ice",
    words: ["water", "ice", "melt", "float", "sink", "bubble", "ocean", "river", "lake", "freeze", "frozen", "wet", "splash", "boat"],
    suggestions: [
      { title: "Sink or float", idea: "Gather ten things from the house. Guess first, then test each one in a tub of water." },
      { title: "Ice race", idea: "Put ice cubes in a few spots around the house and guess which melts first." },
      { title: "Foil boats", idea: "Build boats from foil and see how many coins each can hold before sinking." },
    ],
  },
  {
    topic: "rocks and dirt",
    words: ["rock", "stone", "sand", "dirt", "mud", "soil", "crystal", "pebble", "fossil", "shell", "dig", "volcano"],
    suggestions: [
      { title: "Rock collection", idea: "Collect five rocks and sort them by color, size or how rough they feel." },
      { title: "Mud pies", idea: "Mix soil and water in different amounts. Which mix holds its shape best?" },
      { title: "Scratch test", idea: "Try scratching rocks with a coin or a nail to see which are hardest." },
    ],
  },
  {
    topic: "light and colors",
    words: ["light", "shadow", "color", "colour", "reflection", "mirror", "glow", "shiny", "dark", "bright", "prism"],
    suggestions: [
      { title: "Shadow puppets", idea: "Use a flashlight to make shadows. What happens when the light moves closer?" },
      { title: "Color mixing", idea: "Mix two paint colors at a time and guess the new color before you stir." },
      { title: "Rainbow maker", idea: "Shine sunlight through a glass of water onto white paper to find a rainbow." },
    ],
  },
  {
    topic: "food and cooking",
    words: ["food", "cook", "bake", "egg", "banana", "apple", "fruit", "berry", "blueberry", "bread", "cookie", "kitchen", "taste", "eat", "vegetable"],
    suggestions: [
      { title: "Baking science", idea: "Bake something together and talk about how the dough changes in the oven." },
      { title: "Brown banana", idea: "Leave one banana in the fridge and one on the counter. Which browns first?" },
      { title: "Taste test", idea: "Try foods with eyes closed and guess what they are. Does smell help?" },
    ],
  },
  {
    topic: "the human body",
    words: ["hand", "eye", "ear", "tooth", "teeth", "hair", "heart", "bone", "skin", "sneeze", "body", "nose", "breath", "blood", "muscle"],
    suggestions: [
      { title: "Heartbeat check", idea: "Count heartbeats for 15 seconds, then jump for a minute and count again." },
      { title: "Fingerprints", idea: "Press fingers on an ink pad and compare everyone's prints with a magnifying glass." },
      { title: "Reaction test", idea: "Drop a ruler between their fingers and see how far it falls before they catch it." },
    ],
  },
];

const STARTER: Suggestion[] = [
  { title: "Nature walk", idea: "Go for a short walk and let them pick one thing to take a photo of and ask Nudge about." },
  { title: "Kitchen test", idea: "Try sink-or-float with things from the kitchen. Guess before each one." },
  { title: "Look closer", idea: "Give them a magnifying glass and ten minutes in the backyard or a park." },
];

// A topic needs at least this many matching words before it's named, so one
// passing mention doesn't decide what the child is "into".
const MIN_MATCHES = 2;

/** "bug" matches "bug", "bugs", "bushes"-style "-es", and "berry" → "berries". */
function matches(word: string, key: string): boolean {
  return (
    word === key ||
    word === `${key}s` ||
    word === `${key}es` ||
    (key.endsWith("y") && word === `${key.slice(0, -1)}ies`)
  );
}

/** The topic that comes up most in these texts, or null if none stands out. */
export function findInterest(texts: (string | null)[]): Interest | null {
  const words = texts
    .filter((t): t is string => !!t)
    .join(" ")
    .toLowerCase()
    .split(/[^a-z']+/)
    .map((w) => w.replace(/'s$/, ""));
  let best: Topic | null = null;
  let bestCount = MIN_MATCHES - 1;
  for (const topic of TOPICS) {
    const count = words.filter((w) =>
      topic.words.some((k) => matches(w, k)),
    ).length;
    if (count > bestCount) {
      best = topic;
      bestCount = count;
    }
  }
  return best ? { topic: best.topic, suggestions: best.suggestions } : null;
}

export const starterSuggestions = STARTER;

/**
 * `count` ideas from the list, starting at a different one each day so every
 * idea gets a turn. Stays the same all day, so it doesn't shuffle mid-visit.
 */
export function ideasForToday(
  list: Suggestion[],
  count: number,
  now = new Date(),
): Suggestion[] {
  if (list.length <= count) return list;
  const day = Math.floor(
    Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000,
  );
  return Array.from({ length: count }, (_, i) => list[(day + i) % list.length]);
}
