// Annual proclamations 1006 (2025) and 1427 (2026). Eid dates are
// added by separate proclamations, never inferred from a lunar calendar.
const annual: Record<string, string> = {
  "01-01": "New Year’s Day",
  "04-09": "Araw ng Kagitingan",
  "05-01": "Labor Day",
  "06-12": "Independence Day",
  "08-21": "Ninoy Aquino Day",
  "11-01": "All Saints’ Day",
  "11-02": "All Souls’ Day",
  "11-30": "Bonifacio Day",
  "12-08": "Immaculate Conception",
  "12-24": "Christmas Eve",
  "12-25": "Christmas Day",
  "12-30": "Rizal Day",
  "12-31": "Last Day of the Year",
};
const movable: Record<string, string> = {
  "2026-02-17": "Chinese New Year",
  "2026-03-20": "Eid’l Fitr",
  "2026-04-02": "Maundy Thursday",
  "2026-04-03": "Good Friday",
  "2026-04-04": "Black Saturday",
  "2026-05-27": "Eid’l Adha",
  "2026-08-31": "National Heroes Day",
  "2027-02-06": "Chinese New Year",
  "2027-03-25": "Maundy Thursday",
  "2027-03-26": "Good Friday",
  "2027-03-27": "Black Saturday",
  "2027-08-30": "National Heroes Day",
};
export function holiday(date: string, area: string) {
  if (area === "off") return;
  const md = date.slice(5);
  if (area === "local") {
    if (md === "06-30") return "Tacloban Day"; // RA 7676
    if (md === "10-20") return "Leyte Landing Day"; // RA 1745
  }
  if (/^202[67]-/.test(date)) return movable[date] || annual[md];
}
