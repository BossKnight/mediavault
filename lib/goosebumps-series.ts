import { comparableTitle } from "@/lib/comparable-title";
import type { TitleSeries } from "@/lib/movie-series";

// Every numbered book, in order, from Scholastic's lists. Providers store
// neither the series nor the number, and a title's own prefix can be wrong:
// "Goosebumps - Bride of the Living Dummy" is a Series 2000 book.
const ORIGINAL_SERIES = [
  "Welcome to Dead House",
  "Stay Out of the Basement",
  "Monster Blood",
  "Say Cheese and Die!",
  "The Curse of the Mummy's Tomb",
  "Let's Get Invisible!",
  "Night of the Living Dummy",
  "The Girl Who Cried Monster",
  "Welcome to Camp Nightmare",
  "The Ghost Next Door",
  "The Haunted Mask",
  "Be Careful What You Wish For...",
  "Piano Lessons Can Be Murder",
  "The Werewolf of Fever Swamp",
  "You Can't Scare Me!",
  "One Day at HorrorLand",
  "Why I'm Afraid of Bees",
  "Monster Blood II",
  "Deep Trouble",
  "The Scarecrow Walks at Midnight",
  "Go Eat Worms!",
  "Ghost Beach",
  "Return of the Mummy",
  "Phantom of the Auditorium",
  "Attack of the Mutant",
  "My Hairiest Adventure",
  "A Night in Terror Tower",
  "The Cuckoo Clock of Doom",
  "Monster Blood III",
  "It Came from Beneath the Sink!",
  "Night of the Living Dummy II",
  "The Barking Ghost",
  "The Horror at Camp Jellyjam",
  "Revenge of the Lawn Gnomes",
  "A Shocker on Shock Street",
  "The Haunted Mask II",
  "The Headless Ghost",
  "The Abominable Snowman of Pasadena",
  "How I Got My Shrunken Head",
  "Night of the Living Dummy III",
  "Bad Hare Day",
  "Egg Monsters from Mars",
  "The Beast from the East",
  "Say Cheese and Die - Again!",
  "Ghost Camp",
  "How to Kill a Monster",
  "Legend of the Lost Legend",
  "Attack of the Jack-O'-Lanterns",
  "Vampire Breath",
  "Calling All Creeps!",
  "Beware, the Snowman",
  "How I Learned to Fly",
  "Chicken Chicken",
  "Don't Go to Sleep!",
  "The Blob That Ate Everyone",
  "The Curse of Camp Cold Lake",
  "My Best Friend Is Invisible",
  "Deep Trouble II",
  "The Haunted School",
  "Werewolf Skin",
  "I Live in Your Basement!",
  "Monster Blood IV",
];

const GIVE_YOURSELF_GOOSEBUMPS = [
  "Escape from the Carnival of Horrors",
  "Tick Tock, You're Dead!",
  "Trapped in Bat Wing Hall",
  "The Deadly Experiments of Dr. Eeek",
  "Night in Werewolf Woods",
  "Beware of the Purple Peanut Butter",
  "Under the Magician's Spell",
  "The Curse of the Creeping Coffin",
  "The Knight in Screaming Armor",
  "Diary of a Mad Mummy",
  "Deep in the Jungle of Doom",
  "Welcome to the Wicked Wax Museum",
  "Scream of the Evil Genie",
  "The Creepy Creations of Professor Shock",
  "Please Don't Feed the Vampire!",
  "Secret Agent Grandma",
  "Little Comic Shop of Horrors",
  "Attack of the Beastly Babysitter",
  "Escape from Camp Run-for-Your-Life",
  "Toy Terror: Batteries Included",
  "The Twisted Tale of Tiki Island",
  "Return to the Carnival of Horrors",
  "Zapped in Space",
  "Lost in Stinkeye Swamp",
  "Shop Till You Drop... Dead!",
  "Alone in Snakebite Canyon",
  "Checkout Time at the Dead-End Hotel",
  "Night of a Thousand Claws",
  "Invaders from the Big Screen",
  "You're Plant Food!",
  "The Werewolf of Twisted Tree Lodge",
  "It's Only a Nightmare!",
  "It Came from the Internet",
  "Elevator to Nowhere",
  "Hocus-Pocus Horror",
  "Ship of Ghouls",
  "Escape from Horror House",
  "Into the Twister of Terror",
  "Scary Birthday to You!",
  "Zombie School",
  "Danger Time",
  "All-Day Nightmare",
];

const GIVE_YOURSELF_SPECIAL_EDITIONS = [
  "Into the Jaws of Doom",
  "Return to Terror Tower",
  "Trapped in the Circus of Fear",
  "One Night in Payne House",
  "The Curse of the Cave Creatures",
  "Revenge of the Body Squeezers",
  "Trick or... Trapped!",
  "Weekend at Poison Lake",
];

const SERIES_2000 = [
  "Cry of the Cat",
  "Bride of the Living Dummy",
  "Creature Teacher",
  "Invasion of the Body Squeezers Part 1",
  "Invasion of the Body Squeezers Part 2",
  "I Am Your Evil Twin",
  "Revenge R Us",
  "Fright Camp",
  "Are You Terrified Yet?",
  "Headless Halloween",
  "Attack of the Graveyard Ghouls",
  "Brain Juice",
  "Return to HorrorLand",
  "Jekyll and Heidi",
  "Scream School",
  "The Mummy Walks",
  "The Werewolf in the Living Room",
  "Horrors of the Black Ring",
  "Return to Ghost Camp",
  "Be Afraid - Be Very Afraid!",
  "The Haunted Car",
  "Full Moon Fever",
  "Slappy's Nightmare",
  "Earth Geeks Must Go!",
  "Ghost in the Mirror",
];

const SERIES_PREFIX =
  /^(?:(give yourself goosebumps)|goosebumps (?:series )?2000|(?:classic )?goosebumps)(?:\s+special edition)?\b[\s:#\d.–-]*/i;
const BRACKETED_NOTE = /\s*[([][^)\]]*[)\]]/g;

/** Spacing varies too: "Baby-Sitter" and "Babysitter" are one book. */
const titleKey = (title: string) => comparableTitle(title).replaceAll(" ", "");

const RELEASED_BOOKS = [
  { series: "Goosebumps", titles: ORIGINAL_SERIES },
  { series: "Give Yourself Goosebumps", titles: GIVE_YOURSELF_GOOSEBUMPS },
  { series: "Give Yourself Goosebumps Special Edition", titles: GIVE_YOURSELF_SPECIAL_EDITIONS },
  { series: "Goosebumps Series 2000", titles: SERIES_2000 },
].flatMap(({ series, titles }) => titles.map((title, index) => ({ title, numberLabel: `${series} #${index + 1}` })));
const PLACES = new Map(
  RELEASED_BOOKS.map(({ title, numberLabel }, index) => [titleKey(title), { order: index + 1, numberLabel }]),
);

// A book whose title isn't listed goes after the numbered ones of the series its title names.
const END_OF_GIVE_YOURSELF = RELEASED_BOOKS.length - SERIES_2000.length + 0.5;
const END_OF_ALL = RELEASED_BOOKS.length + 1;

/**
 * An R.L. Stine book's place among the Goosebumps books: the original series,
 * then Give Yourself Goosebumps, then Series 2000, each by number. Null when it
 * isn't a Goosebumps book.
 */
export function automaticGoosebumpsSeries(title: string): TitleSeries | null {
  const [prefix, isGiveYourself] = title.trim().match(SERIES_PREFIX) ?? [];
  const ownTitle = title.trim().slice(prefix?.length ?? 0).replace(BRACKETED_NOTE, "");
  const place = PLACES.get(titleKey(ownTitle));
  if (place === undefined && !prefix) return null;

  return {
    name: "Goosebumps",
    filedUnder: "Goosebumps",
    followsMainFilms: false,
    ...(place ?? { order: isGiveYourself ? END_OF_GIVE_YOURSELF : END_OF_ALL }),
  };
}
