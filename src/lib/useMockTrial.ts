"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase";
import type { TrialDetails } from "@/lib/mockTrial";

type State =
  | { status: "loading" }
  | { status: "not-found" }
  | { status: "error"; message: string }
  | { status: "ready"; trial: TrialDetails };

/** Loads a mock trial by id or invite code, keeps it live, and provides a server-synced clock. */
export function useMockTrial(ref: { trialId?: string; code?: string }, pollMs = 5000) {
  const [state, setState] = useState<State>({ status: "loading" });
  const [now, setNow] = useState(0);
  const offsetRef = useRef(0); // server time minus device time
  const { trialId, code } = ref;

  const reload = useCallback(async () => {
    const { data, error } = await createClient().rpc("get_mock_trial", { p_trial: trialId ?? null, p_code: code ?? null });
    if (error) {
      setState({
        status: "error",
        message: error.code === "PGRST202" ? "Mock trials will work once the mock trial database update has been run." : error.message,
      });
      return;
    }
    if (!data) return setState({ status: "not-found" });
    const trial = data as TrialDetails;
    offsetRef.current = new Date(trial.server_now).getTime() - Date.now();
    setState({ status: "ready", trial });
  }, [trialId, code]);

  // First load + polling as a safety net.
  useEffect(() => {
    let alive = true;
    const run = () => alive && reload();
    run();
    const t = setInterval(run, pollMs);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [reload, pollMs]);

  // Ticking clock (once a second), corrected to the server's time.
  useEffect(() => {
    const tick = () => setNow(Date.now() + offsetRef.current);
    const t = setInterval(tick, 1000);
    const first = setTimeout(tick, 0);
    return () => {
      clearInterval(t);
      clearTimeout(first);
    };
  }, []);

  // Instant updates once we know the trial id and the user can see it.
  const liveId = state.status === "ready" ? state.trial.id : null;
  const canSubscribe = state.status === "ready" && (state.trial.is_creator || !!state.trial.my_seat);
  useEffect(() => {
    if (!liveId || !canSubscribe) return;
    const supabase = createClient();
    const channel = supabase
      .channel(`mock-trial:${liveId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "mock_trial_seats", filter: `trial_id=eq.${liveId}` }, () => reload())
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "mock_trials", filter: `id=eq.${liveId}` }, () => reload())
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [liveId, canSubscribe, reload]);

  return { state, now, reload };
}
