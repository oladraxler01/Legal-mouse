/** Campus Race settings, shared by the app, the admin dashboard and the flyer. */

export const RACE_ENDS_AT = "2027-01-31T23:59:59+01:00"; // also in race_ends_at() in the database
export const RACE_ENDS_LABEL = "31 Jan 2027";
export const RACE_GOAL = 1000;
export const RACE_PRIZES = [50_000, 30_000, 20_000] as const;
export const SITE_URL = "https://legal-mouse.app";
export const REF_COOKIE = "lm_ref";

export const naira = (n: number) => `₦${n.toLocaleString("en-NG")}`;
export const raceEnded = (now = Date.now()) => now > Date.parse(RACE_ENDS_AT);
export const refLink = (code: string) => `${SITE_URL}/r/${code}`;
export const isRaceCode = (c: unknown): c is string => typeof c === "string" && /^[A-Z0-9]{2,16}-[A-Z0-9]{2,10}$/.test(c);

/**
 * Law faculties Legal Mouse works with (from the team's list), plus the Nigerian Law School.
 * `name` is what's saved, `place` is shown beside it in lists, `label` goes on the leaderboard
 * and `short` goes into invite codes (CHIDI-LAG).
 */
export type LawSchool = { name: string; place: string; label: string; short: string };
export const LAW_SCHOOLS: LawSchool[] = [
  { name: "Abia State University", place: "Uturu, Abia State", label: "ABSU", short: "ABSU" },
  { name: "Achievers University", place: "Owo, Ondo State", label: "Achievers", short: "ACHIEVE" },
  { name: "Adamawa State University", place: "Mubi, Adamawa State", label: "ADSU", short: "ADSU" },
  { name: "Adekunle Ajasin University", place: "Akungba-Akoko, Ondo State", label: "AAUA", short: "AAUA" },
  { name: "Adeleke University", place: "Ede, Osun State", label: "Adeleke", short: "ADELEKE" },
  { name: "Admiralty University", place: "Ibusa, Delta State", label: "ADUN", short: "ADUN" },
  { name: "Afe Babalola University", place: "Ado-Ekiti, Ekiti State", label: "ABUAD", short: "ABUAD" },
  { name: "Ahmadu Bello University", place: "Zaria, Kaduna State", label: "ABU", short: "ABU" },
  { name: "Ajayi Crowther University", place: "Oyo, Oyo State", label: "ACU", short: "ACU" },
  { name: "Al-Ansar University", place: "Maiduguri, Borno State", label: "Al-Ansar", short: "ALANSAR" },
  { name: "Al-Hikmah University", place: "Ilorin, Kwara State", label: "Al-Hikmah", short: "HIKMAH" },
  { name: "Alex Ekwueme Federal University", place: "Ndufu-Alike, Ebonyi State", label: "AE-FUNAI", short: "FUNAI" },
  { name: "American University of Nigeria", place: "Yola, Adamawa State", label: "AUN", short: "AUN" },
  { name: "Ambrose Alli University", place: "Ekpoma, Edo State", label: "AAU", short: "AAU" },
  { name: "Anchor University", place: "Ayobo, Lagos State", label: "Anchor", short: "ANCHOR" },
  { name: "Arthur Jarvis University", place: "Akpabuyo (Calabar), Cross River State", label: "Arthur Jarvis", short: "AJU" },
  { name: "Ave-Maria University", place: "Piyanko, Nasarawa State", label: "Ave-Maria", short: "AVEMAR" },
  { name: "Azman University", place: "Kano, Kano State", label: "Azman", short: "AZMAN" },
  { name: "Babcock University", place: "Ilishan-Remo, Ogun State", label: "Babcock", short: "BABCOCK" },
  { name: "Bauchi State University", place: "Gadau, Bauchi State", label: "BASUG", short: "BASUG" },
  { name: "Bayero University", place: "Kano, Kano State", label: "BUK", short: "BUK" },
  { name: "Baze University", place: "Abuja", label: "Baze", short: "BAZE" },
  { name: "Benson Idahosa University", place: "Benin City, Edo State", label: "BIU", short: "BIU" },
  { name: "Bingham University", place: "Karu, Nasarawa State", label: "Bingham", short: "BINGHAM" },
  { name: "Bowen University", place: "Iwo, Osun State", label: "Bowen", short: "BOWEN" },
  { name: "Caleb University", place: "Imota, Lagos State", label: "Caleb", short: "CALEB" },
  { name: "Chrisland University", place: "Abeokuta, Ogun State", label: "Chrisland", short: "CHRISLA" },
  { name: "Christopher University", place: "Mowe, Ogun State", label: "Christopher", short: "CHRISTO" },
  { name: "Chukwuemeka Odumegwu Ojukwu University", place: "Igbariam, Anambra State", label: "COOU", short: "COOU" },
  { name: "Confluence University of Science and Technology", place: "Osara, Kogi State", label: "CUSTECH", short: "CUSTECH" },
  { name: "Crescent University", place: "Abeokuta, Ogun State", label: "Crescent", short: "CRESCEN" },
  { name: "Delta State University", place: "Abraka, Delta State", label: "DELSU", short: "DELSU" },
  { name: "Ebonyi State University", place: "Abakaliki, Ebonyi State", label: "EBSU", short: "EBSU" },
  { name: "Edwin Clark University", place: "Kiagbodo, Delta State", label: "ECU", short: "ECU" },
  { name: "Edo University", place: "Iyamho (Uzairue), Edo State", label: "Edo Uni", short: "EUI" },
  { name: "Ekiti State University", place: "Ado-Ekiti, Ekiti State", label: "EKSU", short: "EKSU" },
  { name: "El-Amin University", place: "Minna, Niger State", label: "El-Amin", short: "ELAMIN" },
  { name: "Elizade University", place: "Ilara-Mokin, Ondo State", label: "Elizade", short: "ELIZADE" },
  { name: "Enugu State University of Science and Technology", place: "Agbani, Enugu State", label: "ESUT", short: "ESUT" },
  { name: "Federal University, Dutsin-Ma", place: "Dutsin-Ma, Katsina State", label: "FUDMA", short: "FUDMA" },
  { name: "Federal University, Lokoja", place: "Lokoja, Kogi State", label: "FULOKOJA", short: "FULOKOJ" },
  { name: "Federal University, Otuoke", place: "Otuoke, Bayelsa State", label: "FUOTUOKE", short: "FUO" },
  { name: "Federal University, Wukari", place: "Wukari, Taraba State", label: "FUWUKARI", short: "FUW" },
  { name: "Fountain University", place: "Osogbo, Osun State", label: "Fountain", short: "FOUNTAI" },
  { name: "Godfrey Okoye University", place: "Enugu State", label: "GOUNI", short: "GOUNI" },
  { name: "Gombe State University", place: "Gombe State", label: "GSU", short: "GSU" },
  { name: "Gregory University", place: "Uturu, Abia State", label: "Gregory", short: "GREGORY" },
  { name: "Hensard University", place: "Toru-Orua, Bayelsa State", label: "Hensard", short: "HENSARD" },
  { name: "Ibrahim Babangida University", place: "Lapai, Niger State", label: "IBBUL", short: "IBBUL" },
  { name: "Igbinedion University", place: "Okada, Edo State", label: "IUO", short: "IUO" },
  { name: "Imo State University", place: "Owerri, Imo State", label: "IMSU", short: "IMSU" },
  { name: "Joseph Ayo Babalola University", place: "Ikeji-Arakeji, Osun State", label: "JABU", short: "JABU" },
  { name: "Kingsley Ozumba Mbadiwe University", place: "Ogboko, Imo State", label: "KOMU", short: "KOMU" },
  { name: "Koladaisi University", place: "Ibadan, Oyo State", label: "Koladaisi", short: "KOLADAI" },
  { name: "Kwara State University", place: "Malete, Kwara State", label: "KWASU", short: "KWASU" },
  { name: "Lagos State University", place: "Ojo, Lagos State", label: "LASU", short: "LASU" },
  { name: "Lead City University", place: "Ibadan, Oyo State", label: "Lead City", short: "LCU" },
  { name: "Madonna University", place: "Okija, Anambra State", label: "Madonna", short: "MADONNA" },
  { name: "Maduka University", place: "Enugu State", label: "Maduka", short: "MADUKA" },
  { name: "Margaret Lawrence University", place: "Abuja, FCT", label: "MLU", short: "MLU" },
  { name: "Maryam Abacha American University", place: "Kano, Kano State", label: "MAAUN", short: "MAAUN" },
  { name: "McPherson University", place: "Seriki-Sotayo, Ogun State", label: "McPherson", short: "MCPU" },
  { name: "Mewar International University", place: "Masaka, Nasarawa State", label: "Mewar", short: "MEWAR" },
  { name: "Modibbo Adama University", place: "Yola, Adamawa State", label: "MAU", short: "MAU" },
  { name: "Nasarawa State University", place: "Keffi, Nasarawa State", label: "NSUK", short: "NSUK" },
  { name: "Newgate University", place: "Minna, Niger State", label: "Newgate", short: "NEWGATE" },
  { name: "Niger Delta University", place: "Wilberforce Island, Bayelsa State", label: "NDU", short: "NDU" },
  { name: "Nigerian-British University", place: "Asa, Abia State", label: "NBU", short: "NBU" },
  { name: "Nile University", place: "Abuja", label: "Nile", short: "NILE" },
  { name: "Nnamdi Azikiwe University", place: "Awka, Anambra State", label: "UNIZIK", short: "UNIZIK" },
  { name: "North-Eastern University", place: "Gombe State", label: "NEU", short: "NEU" },
  { name: "Yusuf Maitama Sule University (Northwest University)", place: "Kano, Kano State", label: "YUMSUK", short: "YUMSUK" },
  { name: "Northwest University", place: "Kalambaina, Wamakko, Sokoto State", label: "NWU Sokoto", short: "NWUSOK" },
  { name: "Novena University", place: "Ogume, Delta State", label: "Novena", short: "NOVENA" },
  { name: "Obafemi Awolowo University", place: "Ile-Ife, Osun State", label: "OAU", short: "OAU" },
  { name: "Olabisi Onabanjo University", place: "Ago-Iwoye, Ogun State", label: "OOU", short: "OOU" },
  { name: "Osun State University", place: "Osogbo, Osun State", label: "UNIOSUN", short: "UNIOSUN" },
  { name: "Peter University", place: "Achina/Onneh, Anambra State", label: "Peter", short: "PETER" },
  { name: "Philomath University", place: "Abuja, FCT", label: "Philomath", short: "PHILOMA" },
  { name: "Plateau State University", place: "Bokkos, Plateau State", label: "PLASU", short: "PLASU" },
  { name: "Nigeria Police Academy", place: "Wudil, Kano State", label: "POLAC", short: "POLAC" },
  { name: "Prime University", place: "Abuja, FCT", label: "Prime", short: "PRIME" },
  { name: "Prince Abubakar Audu University", place: "Anyigba, Kogi State", label: "PAAU", short: "PAAU" },
  { name: "Rayhaan University", place: "Birnin-Kebbi, Kebbi State", label: "Rayhaan", short: "RAYHAAN" },
  { name: "Redeemer's University", place: "Ede, Osun State", label: "RUN", short: "RUN" },
  { name: "Renaissance University", place: "Ugbawka, Enugu State", label: "Renaissance", short: "RENAIS" },
  { name: "Rev. Fr. Moses Orshio Adasu University (formerly Benue State University)", place: "Makurdi, Benue State", label: "BSU", short: "BSU" },
  { name: "Rivers State University", place: "Port Harcourt, Rivers State", label: "RSU", short: "RSU" },
  { name: "Salem University", place: "Lokoja, Kogi State", label: "Salem", short: "SALEM" },
  { name: "Sam Maris University", place: "Supare-Akoko, Ondo State", label: "Sam Maris", short: "SAMMARI" },
  { name: "Shanahan University", place: "Onitsha, Anambra State", label: "Shanahan", short: "SHANAHA" },
  { name: "Skyline University", place: "Kano, Kano State", label: "Skyline", short: "SKYLINE" },
  { name: "Taraba State University", place: "Jalingo, Taraba State", label: "TSU", short: "TSU" },
  { name: "Thomas Adewumi University", place: "Oko-Irese, Kwara State", label: "TAU", short: "TAU" },
  { name: "Topfaith University", place: "Mkpatak, Akwa Ibom State", label: "Topfaith", short: "TOPFAIT" },
  { name: "Umaru Musa Yar'Adua University", place: "Katsina, Katsina State", label: "UMYU", short: "UMYU" },
  { name: "University of Abuja", place: "Abuja, FCT", label: "UNIABUJA", short: "ABUJA" },
  { name: "University of Benin", place: "Benin City, Edo State", label: "UNIBEN", short: "UNIBEN" },
  { name: "University of Calabar", place: "Calabar, Cross River State", label: "UNICAL", short: "UNICAL" },
  { name: "University of Delta", place: "Agbor, Delta State", label: "UNIDEL", short: "UNIDEL" },
  { name: "University of Ibadan", place: "Ibadan, Oyo State", label: "UI", short: "UI" },
  { name: "University of Ilesa", place: "Ilesa, Osun State", label: "UNILESA", short: "UNILESA" },
  { name: "University of Ilorin", place: "Ilorin, Kwara State", label: "UNILORIN", short: "ILORIN" },
  { name: "University of Jos", place: "Jos, Plateau State", label: "UNIJOS", short: "UNIJOS" },
  { name: "University of Lagos", place: "Akoka, Lagos State", label: "UNILAG", short: "LAG" },
  { name: "University of Maiduguri", place: "Maiduguri, Borno State", label: "UNIMAID", short: "UNIMAID" },
  { name: "University of Nigeria, Nsukka", place: "Nsukka, Enugu State", label: "UNN", short: "UNN" },
  { name: "University of Port Harcourt", place: "Port Harcourt, Rivers State", label: "UNIPORT", short: "UNIPORT" },
  { name: "University of Uyo", place: "Uyo, Akwa Ibom State", label: "UNIUYO", short: "UNIUYO" },
  { name: "University on the Niger", place: "Umunya, Anambra State", label: "UNU", short: "UNU" },
  { name: "Usmanu Danfodiyo University", place: "Sokoto, Sokoto State", label: "UDUS", short: "UDUS" },
  { name: "Veritas University", place: "Bwari, Abuja", label: "Veritas", short: "VERITAS" },
  { name: "Wesley University", place: "Ondo, Ondo State", label: "Wesley", short: "WESLEY" },
  { name: "Yobe State University", place: "Damaturu, Yobe State", label: "YSU", short: "YSU" },
  { name: "Nigerian Law School", place: "All campuses", label: "Law School", short: "NLS" },
];

/** What a school looks like in a dropdown: "University of Lagos, Akoka, Lagos State". */
export const schoolOption = (s: LawSchool) => `${s.name}, ${s.place}`;

export const RACE_LEVELS = ["100L", "200L", "300L", "400L", "500L", "Law School"];

/** Short label for a school, used on the leaderboard ("University of Lagos" → "UNILAG"). */
export function schoolLabel(school: string) {
  const known = LAW_SCHOOLS.find((s) => s.name === school);
  if (known) return known.label;
  const m = school.match(/\(([^)]+)\)\s*$/); // older saved names like "University of Lagos (UNILAG)"
  return m ? m[1] : school;
}

/** A readable invite code: first name + school, e.g. CHIDI-LAG. The caller adds a number if taken. */
export function baseCode(fullName: string, school: string) {
  const first = (fullName.trim().split(/\s+/)[0] || "LM").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12) || "LM";
  const known = LAW_SCHOOLS.find((s) => s.name === school);
  const short = (known?.short || schoolLabel(school)).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 7) || "LM";
  return `${first.length < 2 ? first + "X" : first}-${short.length < 2 ? short + "X" : short}`;
}

const norm = (s: string) => s.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();
const SKIP = new Set(["university", "of", "the", "state", "federal", "faculty", "law", "college", "and", "nigeria"]);
const core = (s: string) => norm(s).split(" ").filter((w) => w && !SKIP.has(w)).join(" ");

/**
 * Finds which law school a typed school name means ("unilag", "University of Lagos, Akoka",
 * "Nnamdi Azikiwe University Awka" → the LAW_SCHOOLS name). Null when it isn't clear.
 */
// Common misspellings and old names seen on the waitlist.
const ALIASES: [RegExp, string][] = [
  [/\bazikwe\b/g, "azikiwe"],
  [/^(unzik|unizk|uniziks?)\b/, "unizik"],
  [/^negate\b/, "newgate"],
  [/\bal ?hikm?i?mah\b|\bal ?hikma\b|\balhikimah\b/g, "al hikmah"],
  [/^princes\b/, "prince"],
  [/^uyo$/, "university of uyo"],
  [/^kogi state university\b/, "prince abubakar audu university"], // KSU was renamed PAAU
  [/^(moaum|(rev(erend)? )?(father |fr )?moses orshio( adasu)? university\b.*|benue state university\b.*)$/, "bsu"],
];

export function matchSchool(typed: string | null | undefined): string | null {
  if (!typed) return null;
  let t = norm(typed);
  for (const [re, to] of ALIASES) t = t.replace(re, to);
  typed = t;
  if (!t) return null;
  const words = new Set(t.split(" "));
  const ct = ` ${core(typed)} `;
  const pick = (f: (s: LawSchool) => boolean) => {
    const hits = LAW_SCHOOLS.filter(f);
    return hits.length === 1 ? hits[0].name : hits.length > 1 ? "" : null;
  };
  // Strongest first: the full name, then the short form (UNILAG), then the distinctive words.
  for (const f of [
    (s: LawSchool) => t === norm(s.name) || t === norm(schoolOption(s)) || t.startsWith(norm(s.name) + " "),
    (s: LawSchool) => [s.label, s.short].some((k) => k.length >= 3 && words.has(norm(k))),
    (s: LawSchool) => { const c = core(s.name); return c.length >= 4 && ct.startsWith(` ${c} `); },
    // Spelling without the hyphen or space ("Alhikmah" for "Al-Hikmah").
    (s: LawSchool) => { const c = core(s.name).replace(/ /g, ""); return c.length >= 4 && core(typed).replace(/ /g, "").startsWith(c); },
  ]) {
    const r = pick(f);
    if (r !== null) return r || null;
  }
  return null;
}
