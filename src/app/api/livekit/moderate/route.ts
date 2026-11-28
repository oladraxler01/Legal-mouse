import { getServerSupabase, unauthorizedResponse } from "@/lib/supabaseServer";
import { alwaysSpeaks, roomService, speakingPermission, trialRoomName } from "@/lib/livekitServer";

/**
 * Courtroom controls for the presiding judge (or the creator when the AI judge presides):
 *  grant      give a participant the floor (they may speak)
 *  revoke     take the floor back
 *  revoke_all silence everyone who doesn't always speak (counsel, witnesses)
 *  lower_hand clear a participant's raised hand
 */
export async function POST(req: Request) {
  const supabase = await getServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return unauthorizedResponse();

  const { trialId, action, identity } = await req.json().catch(() => ({}));
  if (!trialId || !action) return Response.json({ error: "Missing trial or action." }, { status: 400 });

  const { data: isModerator } = await supabase.rpc("is_trial_moderator", { tid: trialId });
  if (!isModerator) return Response.json({ error: "Only the presiding judge can do that." }, { status: 403 });

  const svc = roomService();
  if (!svc) return Response.json({ error: "Live audio isn't set up yet." }, { status: 503 });
  const room = trialRoomName(trialId);

  try {
    if (action === "grant" || action === "revoke") {
      if (!identity) return Response.json({ error: "Missing participant." }, { status: 400 });
      await svc.updateParticipant(room, identity, {
        permission: speakingPermission(action === "grant"),
        attributes: { floor: action === "grant" ? "1" : "", hand: "" },
      });
    } else if (action === "lower_hand") {
      await svc.updateParticipant(room, identity, { attributes: { hand: "" } });
    } else if (action === "revoke_all") {
      const people = await svc.listParticipants(room);
      await Promise.all(
        people
          .filter((p) => {
            const seat = p.attributes?.seat || "";
            return seat !== "audience" && !alwaysSpeaks(seat, p.attributes?.moderator === "1");
          })
          .map((p) => svc.updateParticipant(room, p.identity, { permission: speakingPermission(false), attributes: { floor: "" } }))
      );
    } else {
      return Response.json({ error: "Unknown action." }, { status: 400 });
    }
    return Response.json({ ok: true });
  } catch (err: unknown) {
    console.error("Courtroom moderation failed:", err);
    return Response.json({ error: "That person may have left the courtroom." }, { status: 409 });
  }
}
