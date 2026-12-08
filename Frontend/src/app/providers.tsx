"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Provider } from "react-redux";
import { makeStore, type AppDispatch, type AppStore } from "@/store";
import { subscribeLiveEvents } from "@/features/live-events/slice";

export function Providers({ children }: { children: ReactNode }) {
  const storeRef = useRef<AppStore | null>(null);
  if (storeRef.current === null) {
    storeRef.current = makeStore();
  }

  const dispatch = storeRef.current.dispatch as AppDispatch;

  // Open the realtime subscription once for the whole client tree. The thunk
  // is a no-op when the Neon proxy URL is not configured.
  useEffect(() => {
    void dispatch(subscribeLiveEvents());
    return () => {
      // Leave the feed connected across route changes; teardown happens on
      // unmount of the root providers (full page unload).
    };
  }, [dispatch]);

  return <Provider store={storeRef.current}>{children}</Provider>;
}