"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { call, messageOf, Problem } from "./call";

/**
 * Loads data and, if `every` is set, keeps it fresh while the tab is visible.
 * After a failed refresh the last good data stays, with `error` saying it may be out of date.
 */
export function useLive<T>(path: string | null, every?: number) {
  const [state, setState] = useState<{ path: string | null; data?: T; error?: string }>({ path });
  const latest = useRef(0);
  const router = useRouter();

  const reload = useCallback(async () => {
    if (!path) return;
    const mine = ++latest.current;
    try {
      const data = await call<T>(path);
      if (mine === latest.current) setState({ path, data });
    } catch (error) {
      if (error instanceof Problem && error.status === 401) router.replace("/login");
      if (mine === latest.current) setState((s) => ({ path, data: s.path === path ? s.data : undefined, error: messageOf(error) }));
    }
  }, [path, router]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    const tick = async () => {
      if (document.visibilityState === "visible") await reload();
      if (every && !stopped) timer = setTimeout(tick, every);
    };
    const wake = () => { if (every && document.visibilityState === "visible") void reload(); };
    void tick();
    document.addEventListener("visibilitychange", wake);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [reload, every]);

  const fresh = state.path === path;
  return { data: state.data, error: fresh ? state.error : undefined, loading: !fresh || (!state.data && !state.error), reload };
}
