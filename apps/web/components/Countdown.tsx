"use client";

import { useEffect, useState } from "react";
import { formatCountdown } from "@/lib/landing";

/** Live time left until a unix deadline; shows `after` once it has passed. */
export function Countdown({ deadline, after }: { deadline: number; after: string }) {
  const [now, setNow] = useState(() => Date.now() / 1000);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now() / 1000), 1000);
    return () => clearInterval(t);
  }, []);
  const left = deadline - now;
  return (
    <b className="tab" suppressHydrationWarning>
      {left > 0 ? formatCountdown(left) : after}
    </b>
  );
}
