import { id, type Row } from "../supabase/functions/_shared/core.ts";
// Recognize one enrollment line. Interpret the meridiem on the end time as shared
// except when crossing noon. Never auto-commit or retain the original scan.
export function parseLine(
  line: string,
  term: string,
  example: Row[],
): Row | null {
  const m = line.match(/\b([a-z]{2,6})\s*[-–]\s*(\d{2,4}L?)\b/i);
  if (!m) return null;
  const code = (m[1] + "-" + m[2]).toUpperCase(),
    rest = line.slice((m.index || 0) + m[0].length).trim();
  const known = example.find((c) => c.code === code);
  const result: Row = known
    ? { ...known }
    : {
        id: id(),
        kind: "class",
        term,
        code,
        title: rest,
        type: code.endsWith("L") ? "Lab" : "Lecture",
        units: 0,
        color: "#c9e7dc",
        days: [],
        start: "",
        end: "",
      };
  const parts = rest.match(
    /^(.*?)\s+(\d(?:\.\d+)?)\s+(?:1\s+)?(\d{1,2})(?::(\d\d))?\s*(am|pm)?\s*[-–]\s*(\d{1,2})(?::(\d\d))?\s*(am|pm)\s+(MTH|MWF|TTH|TF|MW|WF|TH|MON|TUE|WED|THU|FRI|SAT|SUN|M|T|W|F|S)\b\s*(\S+)?\s*(.*)$/i,
  );
  if (!parts) return result;
  const [
    ,
    title,
    units,
    h1,
    min1,
    half1,
    h2,
    min2,
    half2,
    pattern,
    room,
    tail,
  ] = parts;
  const days: Record<string, number[]> = {
    MTH: [1, 4],
    MWF: [1, 3, 5],
    TTH: [2, 4],
    TF: [2, 5],
    MW: [1, 3],
    WF: [3, 5],
    TH: [4],
    MON: [1],
    TUE: [2],
    WED: [3],
    THU: [4],
    FRI: [5],
    SAT: [6],
    SUN: [0],
    M: [1],
    T: [2],
    W: [3],
    F: [5],
    S: [6],
  };
  const convert = (h: string, min: string, half: string) =>
    String((+h % 12) + (half.toLowerCase() === "pm" ? 12 : 0)).padStart(
      2,
      "0",
    ) +
    ":" +
    (min || "00");
  const start = convert(
      h1,
      min1,
      half1 ||
        (+h1 % 12 > +h2 % 12 && half2.toLowerCase() === "pm" ? "am" : half2),
    ),
    end = convert(h2, min2, half2);
  if (
    start >= end ||
    +h1 > 12 ||
    +h2 > 12 ||
    Number(min1) > 59 ||
    Number(min2) > 59
  )
    return result;
  return {
    ...result,
    title: known?.title || title.trim(),
    units: +units,
    start,
    end,
    days: days[pattern.toUpperCase()],
    room: room || "",
    instructor: tail.replace(/^[A-Z]+\/?\d+\w*\s+/i, "").trim(),
  };
}
