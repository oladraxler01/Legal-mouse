import { getSessionUser, unauthorizedResponse } from "@/lib/supabaseServer";
import { getAdminSupabase } from "@/lib/supabaseAdmin";
import { paystackCheckoutOpen } from "@/lib/svBilling";
import { coursePriceNgn, myCourses } from "@/lib/courseAccess";
import { COURSE_SLUGS, FREE_COURSES } from "@/lib/courses";

export const runtime = "nodejs";

/** This student's courses for the current session, and the price of an extra course. */
export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  const mine = await myCourses(user.id);
  return Response.json({ ...mine, price: coursePriceNgn(), online: paystackCheckoutOpen() });
}

/** Saves the 5 courses picked for this session. They can't be changed until the school's new session. */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  const { courses } = (await req.json().catch(() => ({}))) as { courses?: unknown };
  const list = Array.isArray(courses) ? [...new Set(courses.filter((c): c is string => typeof c === "string" && COURSE_SLUGS.has(c)))] : [];
  if (list.length !== FREE_COURSES) return Response.json({ error: `Pick ${FREE_COURSES} courses.` }, { status: 400 });

  const mine = await myCourses(user.id);
  if (!mine.enabled) return Response.json({ error: "Course selection isn't switched on yet." }, { status: 503 });
  if (!mine.needsPick) return Response.json({ error: "You've already picked your courses for this session." }, { status: 409 });

  const { error } = await getAdminSupabase()
    .from("student_courses")
    .insert(list.map((course) => ({ user_id: user.id, course, source: "pick" })));
  if (error) return Response.json({ error: "Couldn't save your courses. Please try again." }, { status: 500 });
  return Response.json(await myCourses(user.id));
}
