// apps/api/src/lib/seedData.js
// Builds test data for local development. Pure: no database, same output for the same seed number,
// so it can be unit tested. scripts/seed.js writes it to MongoDB through lib/seedStore.js.

export const SEED_PASSWORD = "qupdating123";
export const TEST_EMAIL = "test@qup.no";
export const OSLO = { lat: 59.9139, lng: 10.7522 };

const WOMEN = ["Ingrid", "Sofie", "Nora", "Emma", "Maja", "Sara", "Aisha", "Yuki", "Elena", "Leila", "Hanna", "Ida", "Mia", "Amalie", "Thea", "Marta", "Chloé", "Lucía", "Noor", "Mei", "Selma", "Vilde"];
const MEN = ["Jonas", "Emil", "Magnus", "Lukas", "Henrik", "Oskar", "Ahmed", "Kenji", "Mateo", "Daniel", "Sander", "Tobias", "Mohammed", "Erik", "Leon", "Arjun", "Sindre", "Mathias", "Kasper", "Viktor", "Adrian", "Filip"];
const NONBINARY = ["Alex", "Robin", "Kim", "Sam", "Charlie", "Eli"];

const BIOS = [
  "Turer i marka i helgene, kaffe hele uka.",
  "Looking for someone to explore Oslo's food scene with.",
  "Klatrer, leser og lager altfor mye pasta.",
  "Dog person. Sunday swims at Sørenga, all year round.",
  "Nyflyttet til Oslo – vis meg favorittstedet ditt!",
  "Konserter, brettspill og lange samtaler.",
  "Learning Norwegian, happy to swap for Japanese lessons.",
  "Ski i vinter, seil i sommer.",
  "Engineer by day, amateur baker by night.",
  "",
];

const LOCALES = ["nb", "nb", "nb", "nb", "en", "en", "sv", "da", "de", "ja", "ar", "es", "pl"];

const MESSAGES = [
  { fromTest: false, text: "Hei! Så du liker Sørenga også? 😊", minutesAgo: 180 },
  { fromTest: true, text: "Ja! Badet der i går, iskaldt men verdt det.", minutesAgo: 170 },
  { fromTest: false, text: "Haha, modig. Kaffe en dag denne uka?", minutesAgo: 25 },
];

// Reports for the admin page: two about the same man (one with a pushy chat), spam with a link, a fake
// profile, and one that probably breaks no rule. "r" is the reporter, "x" the reported person.
const PUSHY_CHAT = [
  { by: "r", text: "Hei! Fine bilder fra Lofoten 😊" },
  { by: "x", text: "Takk. Send noen flere bilder av deg da" },
  { by: "r", text: "Haha, kanskje vi kan prate litt først?" },
  { by: "x", text: "Hvorfor svarer du ikke" },
  { by: "x", text: "Hallo??" },
  { by: "x", text: "Du kaster bort tiden min" },
];
const SPAM_CHAT = [
  { by: "x", text: "Hei! Du virker hyggelig 😊" },
  { by: "r", text: "Hei, takk! I like måte" },
  { by: "x", text: "Jeg er sjelden her inne, skriv til meg på siden min i stedet: gratis-kryptotips.example" },
  { by: "x", text: "Der får du gratis tips også, du kommer til å takke meg 😉" },
];
const REPORT_CASES = [
  { about: "pushy", reason: "harassment", details: "Fortsatte å skrive etter at jeg ikke svarte med en gang, og ble frekk.", chat: PUSHY_CHAT, hoursAgo: 30 },
  { about: "pushy", reason: "harassment", details: "Ville ha bilder før vi hadde skrevet noe.", hoursAgo: 6 },
  { about: "spam", reason: "spam", details: "Sender en lenke i alle chatter.", chat: SPAM_CHAT, hoursAgo: 20 },
  { about: "fake", reason: "fake", details: "Bildene ser ut som de er fra en reklame.", hoursAgo: 44 },
  { about: "unsure", reason: "other", details: "Skriver at han er 25, men ser eldre ut.", hoursAgo: 3 },
];

/**
 * Picks reported people and reporters among those who don't take part in the test account's likes and match,
 * so the admin page has something to handle. Too few profiles → no reports.
 */
function buildReports(people, offset, now) {
  const free = people.map((p, i) => ({ ...p, index: i + offset })).filter((p) => !p.fitsTest);
  const men = free.filter((p) => p.gender === "man");
  if (men.length < 2 || free.length < 9) return { reports: [], blocks: [], matches: [] };

  const reported = { pushy: men[0].index, unsure: men[1].index };
  const rest = free.filter((p) => p.index !== reported.pushy && p.index !== reported.unsure).map((p) => p.index);
  reported.spam = rest[0];
  reported.fake = rest[1];
  const reporters = rest.slice(2);

  const reports = [];
  const blocks = [];
  const matches = [];
  REPORT_CASES.forEach((c, i) => {
    const from = reporters[i];
    const about = reported[c.about];
    const createdAt = new Date(now.getTime() - c.hoursAgo * 60 * 60_000);
    reports.push({ from, about, reason: c.reason, details: c.details, createdAt });
    blocks.push({ from, to: about }); // reporting also blocks, like in the app
    if (c.chat) {
      matches.push({
        users: [from, about],
        endedAt: createdAt, // and ends the match
        messages: c.chat.map((m, j) => ({
          from: m.by === "r" ? from : about,
          text: m.text,
          createdAt: new Date(createdAt.getTime() - (c.chat.length - j) * 7 * 60_000),
        })),
      });
    }
  });
  return { reports, blocks, matches };
}

/** Small deterministic random generator (mulberry32). */
function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A point `km` away from `from` in direction `bearing` (radians). */
export function offset(from, km, bearing) {
  const lat = from.lat + (km / 111.32) * Math.cos(bearing);
  const lng = from.lng + (km / (111.32 * Math.cos((from.lat * Math.PI) / 180))) * Math.sin(bearing);
  return { lat, lng };
}

/** Great-circle distance in km. */
export function distanceKm(a, b) {
  const r = (d) => (d * Math.PI) / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

function birthDateFor(age, now, rand) {
  const d = new Date(now);
  d.setUTCFullYear(d.getUTCFullYear() - age);
  d.setUTCDate(d.getUTCDate() - Math.floor(rand() * 300) - 5); // a few days to ~10 months after the birthday
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

/**
 * Returns { users, likes, matches }. Likes and matches refer to users by index; users[0] is the test account.
 *
 * `photos` lists photo URLs per gender: { woman: [...], man: [...], nonbinary: [...] }.
 * Every seeded person gets exactly one of them and no photo is used twice, so the number of
 * profiles follows the photos: one woman per woman photo, and so on. The test account is you,
 * so it takes no photo from the folders (add your own in the app).
 * - Up to `likersOfTest` women already like the test account, so liking them back gives a match.
 * - One more woman already has a match with the test account, with a short chat.
 */
export function buildSeedData({ now = new Date(), center = OSLO, likersOfTest = 8, photos = {}, seed = 42 } = {}) {
  const rand = random(seed);
  const pick = (list) => list[Math.floor(rand() * list.length)];
  const women = [...(photos.woman ?? [])];
  const men = [...(photos.man ?? [])];
  const nonbinary = [...(photos.nonbinary ?? [])];

  const test = {
    email: TEST_EMAIL,
    name: "Test",
    gender: "man",
    interestedIn: ["woman"],
    birthDate: birthDateFor(35, now, rand),
    bio: "Testkonto for Qup Dating.",
    ageMin: 18,
    ageMax: 60,
    maxDistanceKm: 50,
    locale: "nb",
    location: { ...center },
    photos: [],
    lastActiveAt: now,
  };

  // Mix the genders so Discover doesn't show all women first, then all men
  const slots = [];
  const longest = Math.max(women.length, men.length, nonbinary.length);
  for (let i = 0; i < longest; i++) {
    if (women[i]) slots.push(["woman", women[i]]);
    if (men[i]) slots.push(["man", men[i]]);
    if (nonbinary[i]) slots.push(["nonbinary", nonbinary[i]]);
  }

  const names = { woman: WOMEN, man: MEN, nonbinary: NONBINARY };
  const perGender = { woman: 0, man: 0, nonbinary: 0 };
  const pad = String(slots.length).length < 2 ? 2 : String(slots.length).length;
  let womenSoFar = 0;

  const people = slots.map(([gender, photoUrl], i) => {
    const n = perGender[gender]++;
    const list = names[gender];
    const round = Math.floor(n / list.length);
    const name = round ? `${list[n % list.length]} ${String.fromCharCode(65 + round)}.` : list[n % list.length];

    // The first women are guaranteed to fit the test account: they're the ones who like it
    const fitsTest = gender === "woman" && womenSoFar++ < likersOfTest + 1;

    let interestedIn;
    if (fitsTest) interestedIn = rand() < 0.8 ? ["man"] : ["man", "woman"];
    else if (gender === "woman") interestedIn = pick([["man"], ["man"], ["man"], ["woman"], ["man", "woman"]]);
    else if (gender === "man") interestedIn = pick([["woman"], ["woman"], ["woman"], ["man"], ["woman", "man"]]);
    else interestedIn = pick([["woman", "man", "nonbinary"], ["nonbinary"], ["woman", "nonbinary"]]);

    const age = fitsTest ? 26 + Math.floor(rand() * 20) : 21 + Math.floor(rand() * 32);
    // Some people live further than the default 50 km, to show the distance filter working
    const km = fitsTest ? 0.5 + rand() * 25 : 0.5 + rand() * 70;

    return {
      email: `seed-${String(i + 1).padStart(pad, "0")}@seed.qup.no`,
      name,
      gender,
      interestedIn,
      birthDate: birthDateFor(age, now, rand),
      bio: pick(BIOS),
      ageMin: 18,
      ageMax: 99,
      maxDistanceKm: 50,
      locale: pick(LOCALES),
      location: offset(center, km, rand() * 2 * Math.PI),
      photos: [photoUrl],
      lastActiveAt: new Date(now.getTime() - Math.floor(rand() * 7 * 24 * 60) * 60_000),
      fitsTest,
    };
  });

  const users = [test, ...people];
  const fitting = people.map((p, i) => (p.fitsTest ? i + 1 : null)).filter((i) => i !== null);
  const [matchedIndex, ...likers] = fitting;

  const likes = likers.slice(0, likersOfTest).map((from) => ({ from, to: 0, action: "like" }));
  const matches = [];
  if (matchedIndex != null) {
    // The existing match: both liked each other
    likes.push({ from: matchedIndex, to: 0, action: "like" }, { from: 0, to: matchedIndex, action: "like" });
    matches.push({
      users: [0, matchedIndex],
      messages: MESSAGES.map((m) => ({ from: m.fromTest ? 0 : matchedIndex, text: m.text, createdAt: new Date(now.getTime() - m.minutesAgo * 60_000) })),
    });
  }

  const reported = buildReports(people, 1, now);
  matches.push(...reported.matches);

  return { users: users.map(({ fitsTest, ...u }) => u), likes, matches, blocks: reported.blocks, reports: reported.reports };
}
