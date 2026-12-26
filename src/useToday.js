import { useEffect, useState } from "react";
import { todayISO } from "./utils/dates";

const CHECK_MS = 60 * 1000;

/**
 * Today's date, kept current while the page stays open. Checked every minute
 * and on returning to the tab, because timers stop while a laptop sleeps.
 */
export function useToday() {
  const [today, setToday] = useState(() => todayISO());

  useEffect(() => {
    const check = () => setToday(todayISO());
    const timer = setInterval(check, CHECK_MS);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);

  return today;
}
