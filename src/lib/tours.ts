/**
 * The app tours: one main tour on Home, and a short tour for each page.
 * A target is a CSS selector, or "tag|text|closest" to find an element by its text
 * (e.g. "h2|Practise with AI|a" = the link around the heading "Practise with AI").
 * Steps whose target isn't on screen are skipped, so a tour never breaks when a page changes.
 */
export type TourStep = {
  target?: string | string[];
  title: string;
  text: string;
  /** Opens or closes the phone's More menu before this step. */
  more?: boolean;
};
export type Tour = { id: string; path: (p: string) => boolean; steps: TourStep[]; help?: boolean };

const is = (x: string) => (p: string) => p === x;

export const HOME_TOUR: Tour = {
  id: "home",
  path: is("/dashboard"),
  steps: [
    { target: 'input[placeholder^="Search cases"]', title: "Search everything", text: "Type any case, note or topic, like Donoghue or mens rea. Results come from your notes, cases and statutes." },
    { target: "h3|Quick Access|section", title: "Quick access", text: "Your shortcuts. Tap one to jump straight in: ask the Assistant, open your Notes, find Authorities or practise in Coach." },
    { target: ['[data-tour="more"]', "aside"], title: "More", text: "Everything else lives here: Videos, Supervisor, Groups, Templates and your Downloads." },
    { more: true, target: '[data-tour="nav-/assistant"]', title: "Assistant", text: "Ask any legal question and get a clear answer. You can also add a document and ask about it." },
    { more: true, target: '[data-tour="nav-/notes"]', title: "Summary Notes", text: "Notes for your 5 courses. The first 5 topics in each course are free." },
    { more: true, target: '[data-tour="nav-/authorities"]', title: "Authorities", text: "Cases sorted by course, statutes and Black's Law Dictionary, free for everyone." },
    { more: true, target: '[data-tour="nav-/videos"]', title: "Video Vault", text: "Short animated videos that explain key cases and topics in your courses." },
    { more: true, target: '[data-tour="nav-/coach"]', title: "Moot Court Coach", text: "Practise arguing a case before an AI judge, or run a mock trial with friends." },
    { more: true, target: '[data-tour="nav-/supervisor"]', title: "Project Supervisor", text: "Upload your long essay chapter by chapter. It checks your work like a real supervisor and tells you what to fix." },
    { more: true, target: '[data-tour="nav-/community"]', title: "Community", text: "Ask other law students questions and answer theirs." },
    { more: true, target: '[data-tour="nav-/groups"]', title: "Study Groups", text: "Join or start a group for your class or course and study together." },
    { more: true, target: '[data-tour="nav-/downloads"]', title: "My Downloads", text: "Notes and cases you save offline. They open even when you have no data." },
  ],
};

export const PAGE_TOURS: Tour[] = [
  {
    id: "notes",
    path: is("/notes"),
    help: true,
    steps: [
      { target: '[data-tour="course-tabs"]', title: "Your courses", text: "These are the 5 courses you picked. Tap one to see its topics. Swipe for more." },
      { target: '[data-tour="add-course"]', title: "Add a course", text: "Taking a carryover or an extra course? Add it here for ₦500 for the session." },
      { target: '[data-tour="topics"]', title: "Free and Pro topics", text: "Topics 1 to 5 are free in every course you picked. From topic 6 you need Pro." },
      { target: '[data-tour="topics"] button', title: "Read and save", text: "Tap a topic to read it. Tap Save offline to keep it in My Downloads for when you have no data." },
    ],
  },
  {
    id: "authorities",
    path: is("/authorities"),
    help: true,
    steps: [
      { target: "h2|Cases|a", title: "Cases", text: "Every case, sorted by course. Some have an animated video that explains them." },
      { target: "h2|Statutes|a", title: "Statutes", text: "All the statutes in one A to Z list. Search by name." },
      { target: "h2|Black's Law Dictionary|a", title: "Black's Law Dictionary", text: "Look up any legal word or phrase." },
    ],
  },
  {
    id: "cases",
    path: is("/authorities/cases"),
    help: true,
    steps: [
      { target: 'input[placeholder^="Search cases"]', title: "Find a case", text: "Search by name, or tap a course to see only its cases. Your courses come first." },
      { target: "button|Watch Animation|button", title: "Watch the animation", text: "Cases with this button have a short animated video that explains them." },
      { target: "button|View|button", title: "Read the case", text: "Open the full case. Inside, tap Save offline to keep it for when you have no data." },
    ],
  },
  {
    id: "statutes",
    path: is("/authorities/statutes"),
    help: true,
    steps: [
      { target: 'input[placeholder^="Search statutes"]', title: "Find a statute", text: "Every statute in one A to Z list. Type a name to find it fast." },
      { target: "button|Preview|button", title: "Read or save", text: "Preview opens it here. Save offline keeps it in My Downloads." },
    ],
  },
  {
    id: "assistant",
    path: is("/assistant"),
    help: false,
    steps: [
      { target: 'input[placeholder^="Ask a legal question"]', title: "Ask anything", text: "Type a legal question, like the difference between murder and manslaughter." },
      { target: 'button[aria-label="Add a document"]', title: "Add a document", text: "Tap the paperclip to add a note or document, then ask questions about it." },
      { target: "button|Explain promissory|button", title: "Suggested questions", text: "Not sure what to ask? Tap one of these to start." },
      { target: 'button[aria-label="Open your docket"]', title: "Your past chats", text: "Every brief is saved here. Tap New brief to start a fresh one." },
    ],
  },
  {
    id: "videos",
    path: is("/videos"),
    help: true,
    steps: [
      { target: "main .grid > div", title: "Videos for your courses", text: "Short animated videos that explain key cases and topics. Tap one to watch." },
      { target: 'a[href="/courses/add"]', title: "Want more videos?", text: "Add another course to see its videos too." },
    ],
  },
  {
    id: "coach",
    path: is("/coach"),
    help: true,
    steps: [
      { target: "h2|Practise with AI|a", title: "Practise with AI", text: "Argue a case on your own. The AI plays the judge and the other side, then scores you." },
      { target: "h2|Mock trial with friends|a", title: "Mock trial with friends", text: "Book a mock trial, share the invite link, and argue live with your classmates." },
    ],
  },
  {
    id: "community",
    path: is("/community"),
    help: false,
    steps: [
      { target: 'a[href="/community/ask"]', title: "Ask a question", text: "Stuck on a topic? Ask other law students." },
      { target: 'a[href^="/community/"]:not([href="/community/ask"])', title: "Answer and learn", text: "Open a question to read the answers or add yours. The best answer gets marked." },
      { target: 'main [role="button"]', title: "See who's asking", text: "Tap a name to see their year, streak and achievements." },
    ],
  },
  {
    id: "groups",
    path: is("/groups"),
    help: true,
    steps: [
      { target: 'input[placeholder="Search study groups..."]', title: "Find a group", text: "Search for a group for your class or course, or paste an invite link below." },
      { target: 'button[aria-label="Create a group"]', title: "Start a group", text: "Create your own group and invite your friends to study together." },
    ],
  },
  {
    id: "supervisor",
    path: is("/supervisor"),
    help: true,
    steps: [
      { target: 'a[href="/supervisor/new"]', title: "Start a project", text: "Add your approved topic to begin." },
      { target: "h2|My projects|section", title: "Your projects", text: "Upload each chapter for review. You get feedback like a real supervisor, then practise your defence." },
    ],
  },
  {
    id: "templates",
    path: is("/templates"),
    help: true,
    steps: [
      { target: "main button.whitespace-nowrap", title: "Pick a folder", text: "Templates are grouped into Filing, Contracts and Ethics." },
      { target: "main .grid", title: "Download and fill in", text: "Open a template to see it. Templates download to your phone so you can fill them in." },
    ],
  },
  {
    id: "downloads",
    path: is("/downloads"),
    help: true,
    steps: [
      { target: 'input[placeholder="Search my downloads"]', title: "Your saved files", text: "Everything you saved offline. Search or filter by notes, cases and statutes." },
      { target: "main .space-y-2 > div", title: "Open with no data", text: "These open even when you are offline. Tap the three dots to remove one and free up space." },
    ],
  },
  {
    id: "contribute",
    path: is("/contribute"),
    help: true,
    steps: [
      { target: "h3|Upload Notes|button", title: "Share your notes", text: "Upload your notes. Once approved, other students can read them." },
      { target: "h3|Your Stats|div", title: "Earn badges", text: "Approved notes earn points and the Contributor badge on your profile." },
    ],
  },
  {
    id: "profile",
    path: is("/profile"),
    help: true,
    steps: [
      { target: '[data-tour="student-id"]', title: "Your student ID", text: "Your Legal Mouse ID. Use it when you contact the team." },
      { target: "h3|Achievements|section", title: "Streak and achievements", text: "Study every day to grow your streak and unlock badges." },
      { target: '[data-tour="replay-tours"]', title: "Replay the tours", text: "Tap here anytime to see the app tour again." },
    ],
  },
];

/* Which tours this student has seen, kept on this device. */
const KEY = "lm-tours-v1";
type Seen = { done: string[]; voice?: boolean };
function read(): Seen {
  try {
    return { done: [], ...JSON.parse(localStorage.getItem(KEY) || "{}") };
  } catch {
    return { done: [] };
  }
}
const write = (s: Seen) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {}
};
export const tourSeen = (id: string) => read().done.includes(id);
export const markTourSeen = (id: string) => {
  const s = read();
  if (!s.done.includes(id)) write({ ...s, done: [...s.done, id] });
};
export const voicePref = () => read().voice;
export const setVoicePref = (v: boolean) => write({ ...read(), voice: v });
export const resetTours = () => write({ done: [], voice: read().voice });

export const TOUR_EVENT = "lm-tour";
/** Starts a tour now ("home" or a page id). */
export function startTour(id: string) {
  window.dispatchEvent(new CustomEvent(TOUR_EVENT, { detail: id }));
}

/** Finds a step's target, ignoring anything hidden or off the layout. */
export function findTarget(t: string | string[] | undefined): HTMLElement | null {
  if (!t) return null;
  for (const one of Array.isArray(t) ? t : [t]) {
    let els: Element[] = [];
    if (one.includes("|")) {
      const [sel, text, up] = one.split("|");
      els = [...document.querySelectorAll(sel)]
        .filter((e) => (e as HTMLElement).innerText?.trim().toLowerCase().startsWith(text.toLowerCase()))
        .map((e) => (up ? e.closest(up) || e : e));
    } else {
      try {
        els = [...document.querySelectorAll(one)];
      } catch {
        els = [];
      }
    }
    const hit = els.find((e) => {
      const r = e.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== "hidden";
    });
    if (hit) return hit as HTMLElement;
  }
  return null;
}
