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

/** Nigerian universities with a law faculty, plus the Law School. `short` goes into invite codes. */
export const LAW_SCHOOLS: { name: string; short: string }[] = [
  { name: "University of Lagos (UNILAG)", short: "LAG" },
  { name: "University of Ibadan (UI)", short: "UI" },
  { name: "Obafemi Awolowo University (OAU)", short: "OAU" },
  { name: "University of Nigeria, Nsukka (UNN)", short: "UNN" },
  { name: "Ahmadu Bello University (ABU)", short: "ABU" },
  { name: "University of Benin (UNIBEN)", short: "UNIBEN" },
  { name: "Lagos State University (LASU)", short: "LASU" },
  { name: "University of Port Harcourt (UNIPORT)", short: "UNIPORT" },
  { name: "Bayero University Kano (BUK)", short: "BUK" },
  { name: "Nnamdi Azikiwe University (UNIZIK)", short: "UNIZIK" },
  { name: "University of Ilorin (UNILORIN)", short: "ILORIN" },
  { name: "University of Jos (UNIJOS)", short: "UNIJOS" },
  { name: "University of Calabar (UNICAL)", short: "UNICAL" },
  { name: "University of Uyo (UNIUYO)", short: "UNIUYO" },
  { name: "University of Maiduguri (UNIMAID)", short: "UNIMAID" },
  { name: "Usmanu Danfodiyo University (UDUS)", short: "UDUS" },
  { name: "University of Abuja (UNIABUJA)", short: "ABUJA" },
  { name: "Delta State University (DELSU)", short: "DELSU" },
  { name: "Ekiti State University (EKSU)", short: "EKSU" },
  { name: "Adekunle Ajasin University (AAUA)", short: "AAUA" },
  { name: "Olabisi Onabanjo University (OOU)", short: "OOU" },
  { name: "Imo State University (IMSU)", short: "IMSU" },
  { name: "Enugu State University (ESUT)", short: "ESUT" },
  { name: "Abia State University (ABSU)", short: "ABSU" },
  { name: "Rivers State University (RSU)", short: "RSU" },
  { name: "Niger Delta University (NDU)", short: "NDU" },
  { name: "Benue State University (BSU)", short: "BSU" },
  { name: "Kogi State University (KSU)", short: "KSU" },
  { name: "Ebonyi State University (EBSU)", short: "EBSU" },
  { name: "Ambrose Alli University (AAU)", short: "AAU" },
  { name: "Afe Babalola University (ABUAD)", short: "ABUAD" },
  { name: "Babcock University", short: "BABCOCK" },
  { name: "Igbinedion University", short: "IUO" },
  { name: "Bowen University", short: "BOWEN" },
  { name: "Lead City University", short: "LCU" },
  { name: "Baze University", short: "BAZE" },
  { name: "Nile University of Nigeria", short: "NILE" },
  { name: "National Open University (NOUN)", short: "NOUN" },
  { name: "Nigerian Law School", short: "NLS" },
];

export const RACE_LEVELS = ["100L", "200L", "300L", "400L", "500L", "Law School"];

/** Short label for a school, used on the leaderboard ("University of Lagos (UNILAG)" → "UNILAG"). */
export function schoolLabel(school: string) {
  const m = school.match(/\(([^)]+)\)\s*$/);
  return m ? m[1] : school;
}

/** A readable invite code: first name + school, e.g. CHIDI-LAG. The caller adds a number if taken. */
export function baseCode(fullName: string, school: string) {
  const first = (fullName.trim().split(/\s+/)[0] || "LM").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12) || "LM";
  const known = LAW_SCHOOLS.find((s) => s.name === school);
  const short = (known?.short || schoolLabel(school)).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 7) || "LM";
  return `${first.length < 2 ? first + "X" : first}-${short.length < 2 ? short + "X" : short}`;
}
