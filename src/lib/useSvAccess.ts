"use client";

import { useCallback, useEffect, useState } from "react";
import type { SvPlan, SvPlanKind } from "@/lib/svBilling";

interface AccessRow {
  kind: SvPlanKind;
  expires_at: string;
  source: string;
}

export interface SvAccessState {
  loading: boolean;
  plans: Record<SvPlanKind, SvPlan> | null;
  online: boolean;
  /** Active access per kind, with its expiry (computed when loaded, not during render). */
  active: Partial<Record<SvPlanKind, string>>;
  /** Access that existed but has expired. */
  expired: Partial<Record<SvPlanKind, string>>;
  error: string | null;
  reload: () => void;
}

/** The signed-in user's paid Project Supervisor access, plus plan prices. */
export function useSvAccess(): SvAccessState {
  const [state, setState] = useState<Omit<SvAccessState, "reload">>({ loading: true, plans: null, online: false, active: {}, expired: {}, error: null });

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/supervisor/pay", { cache: "no-store" });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Couldn't check your access.");
      const now = Date.now();
      const active: SvAccessState["active"] = {};
      const expired: SvAccessState["expired"] = {};
      for (const a of (body.access || []) as AccessRow[]) {
        if (new Date(a.expires_at).getTime() > now) active[a.kind] = a.expires_at;
        else expired[a.kind] = a.expires_at;
      }
      setState({ loading: false, plans: body.plans, online: !!body.online, active, expired, error: null });
    } catch (e) {
      setState((s) => ({ ...s, loading: false, error: e instanceof Error ? e.message : "Couldn't check your access." }));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return { ...state, reload: load };
}

export const fmtDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { dateStyle: "medium" });
