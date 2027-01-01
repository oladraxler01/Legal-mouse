import { PAY_UNAVAILABLE } from "@/lib/payNotice";
import { getSessionUser, unauthorizedResponse } from "@/lib/supabaseServer";
import { paystack, paystackCheckoutOpen } from "@/lib/svBilling";
import { coursePriceNgn, myCourses } from "@/lib/courseAccess";
import { courseBySlug } from "@/lib/courses";
import { newCourseReference } from "@/lib/courseBilling";

export const runtime = "nodejs";

/** Starts a Paystack checkout for one extra course (this session) and returns the payment page link. */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  const { course: slug } = (await req.json().catch(() => ({}))) as { course?: string };
  const course = typeof slug === "string" ? courseBySlug(slug) : undefined;
  if (!course) return Response.json({ error: "Choose a course." }, { status: 400 });
  if (!paystackCheckoutOpen()) return Response.json({ error: PAY_UNAVAILABLE }, { status: 503 });
  if (!user.email) return Response.json({ error: "Your account needs an email address to pay." }, { status: 400 });

  const mine = await myCourses(user.id);
  if (mine.needsPick) return Response.json({ error: "Pick your 5 courses first." }, { status: 409 });
  if (mine.mine.includes(course.slug)) return Response.json({ error: "You already have this course." }, { status: 409 });

  const price = coursePriceNgn();
  const origin = new URL(req.url).origin;
  const init = await paystack<{ authorization_url: string; reference: string }>("/transaction/initialize", {
    method: "POST",
    body: JSON.stringify({
      email: user.email,
      amount: price * 100,
      currency: "NGN",
      reference: newCourseReference(),
      callback_url: `${origin}/courses/callback`,
      metadata: { user_id: user.id, course: course.slug, custom_fields: [{ display_name: "Course", variable_name: "course", value: course.name }] },
    }),
  });
  if (!init.status) return Response.json({ error: init.message || "Couldn't start the payment." }, { status: 502 });
  return Response.json({ url: init.data.authorization_url, reference: init.data.reference });
}
