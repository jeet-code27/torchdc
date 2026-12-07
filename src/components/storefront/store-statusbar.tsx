"use client";

import * as React from "react";

const HOURS: [number, number][] = [
  [420, 1380], // Sun: 7:00 AM - 11:00 PM (open 7 days a week, same as every day)
  [420, 1380], // Mon: 7:00 AM - 11:00 PM (420 - 1380 mins)
  [420, 1380], // Tue: 7:00 AM - 11:00 PM
  [420, 1380], // Wed: 7:00 AM - 11:00 PM
  [420, 1380], // Thu: 7:00 AM - 11:00 PM
  [420, 1380], // Fri: 7:00 AM - 11:00 PM
  [420, 1380], // Sat: 7:00 AM - 11:00 PM
];

function fmt(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  const ap = h >= 12 ? "PM" : "AM";
  const displayH = h % 12 || 12;
  return `${displayH}${m ? `:${m < 10 ? "0" : ""}${m}` : ""}${ap}`;
}

type DCStatus = { isOpen: boolean; close: string; opens: string; tomorrow: boolean };

/** Open/closed from the store hours in DC time (client site.js openStatus()) */
function getDCStatus(): DCStatus {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/New_York",
      weekday: "short",
      hour: "numeric",
      minute: "numeric",
      hour12: false,
    }).formatToParts(new Date());

    const p: Record<string, string> = {};
    parts.forEach((x) => {
      p[x.type] = x.value;
    });

    const dayIdx = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday);
    const day = dayIdx >= 0 ? dayIdx : 0;
    const nowMins = (parseInt(p.hour || "0", 10) % 24) * 60 + parseInt(p.minute || "0", 10);
    const today = HOURS[day];

    if (today && nowMins >= today[0] && nowMins < today[1]) {
      return { isOpen: true, close: fmt(today[1]), opens: "", tomorrow: false };
    }
    const next = nowMins < today[0] ? today[0] : HOURS[(day + 1) % 7][0];
    return { isOpen: false, close: "", opens: fmt(next), tomorrow: nowMins >= today[0] };
  } catch {
    return { isOpen: true, close: "11PM", opens: "", tomorrow: false };
  }
}

/**
 * One top bar (client site, Nov 30): open/closed status plus "Delivery & Curbside Pickup · No Walk-Ins".
 * Long wording on computers, short wording on phones (.ob-l / .ob-s in the client CSS).
 */
export function StoreStatusbar() {
  const [status, setStatus] = React.useState(getDCStatus);

  React.useEffect(() => {
    const check = () => setStatus(getDCStatus());
    check();
    const timer = setInterval(check, 60000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className={`openbar ${status.isOpen ? "" : "is-closed"}`} role="status">
      <span className="openbar__dot" aria-hidden="true" />
      <span className="openbar__text">
        {status.isOpen ? (
          <>
            <span className="ob-l">
              <strong>Open now</strong> · Until {status.close}
            </span>
            <span className="ob-s">
              <strong>Open till {status.close}</strong>
            </span>
          </>
        ) : (
          <>
            <span className="ob-l">
              <strong>Closed now</strong> · Opens {status.opens}
              {status.tomorrow ? " tomorrow" : ""}
            </span>
            <span className="ob-s">
              <strong>Closed</strong> · Opens {status.opens}
            </span>
          </>
        )}
      </span>
      <span className="openbar__sep" aria-hidden="true">
        ·
      </span>
      <strong className="openbar__walk">
        <span className="ob-l">Delivery &amp; Curbside Pickup · No Walk-Ins</span>
        <span className="ob-s">Delivery &amp; Pickup · No Walk-Ins</span>
      </strong>
    </div>
  );
}

export const StoreStatusBar = StoreStatusbar;
