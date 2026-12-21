import { getSessionUser, unauthorizedResponse } from "@/lib/supabaseServer";
import { pushConfigured, sendPushToUser } from "@/lib/pushServer";

/** Sends a test notification to the student's own phones. */
export async function POST() {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (!pushConfigured()) return Response.json({ error: "Phone notifications aren't set up yet." }, { status: 503 });
  const sent = await sendPushToUser(user.id, {
    title: "Notifications are on ✅",
    body: "This is how Legal Mouse will reach you.",
    url: "/profile/notifications",
    tag: "test",
  });
  if (!sent) return Response.json({ error: "No phone is turned on for notifications yet." }, { status: 404 });
  return Response.json({ sent });
}
