"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { usePathname } from "next/navigation";
import { getBillingStatus } from "@/actions/billing";

const BillingContext = createContext(null);

export function BillingProvider({ children }) {
  const { userId, isLoaded } = useAuth();
  const pathname = usePathname();
  const [state, setState] = useState({});
  const pending = useRef(null);
  const currentUser = useRef(userId);
  useEffect(() => { currentUser.current = userId; }, [userId]);
  const refresh = useCallback(async () => {
    if (!userId) return;
    if (pending.current?.userId === userId) return pending.current.promise;
    const promise = (async () => {
      let result;
      try { result = await getBillingStatus(); }
      catch { result = { error: "Unable to refresh your plan and credits. Please try again." }; }
      if (currentUser.current === userId) setState({ userId, ...result });
      return result;
    })();
    pending.current = { userId, promise };
    try { return await promise; }
    finally { if (pending.current?.promise === promise) pending.current = null; }
  }, [userId]);

  useEffect(() => {
    if (isLoaded && userId) {
      void refresh();
      const onFocus = () => void refresh();
      window.addEventListener("focus", onFocus);
      return () => window.removeEventListener("focus", onFocus);
    }
  }, [isLoaded, userId, pathname, refresh]);

  const account = state.userId === userId ? state : {};
  useEffect(() => {
    if (!account.periodEnd) return;
    const delay = new Date(account.periodEnd).getTime() - Date.now();
    // Recheck when this period expires, including a page left open overnight.
    const timer = window.setTimeout(() => void refresh(), Math.min(Math.max(delay + 1000, 1000), 2147483647));
    return () => window.clearTimeout(timer);
  }, [account.periodEnd, refresh]);

  return <BillingContext.Provider value={{ ...account, refresh, loading: !isLoaded || (!!userId && !account.plan && !account.error) }}>
    {children}
  </BillingContext.Provider>;
}

export const useBilling = () => useContext(BillingContext);
