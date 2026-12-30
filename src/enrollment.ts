import { id, type Row } from "../supabase/functions/_shared/core.ts";

export function blankClass(term: string): Row {
  return {
    id: id(),
    kind: "class",
    term,
    code: "",
    title: "",
    type: "Lecture",
    units: 0,
    color: "#c9e7dc",
    days: [],
    start: "",
    end: "",
  };
}
export function printedUnits(text: string) {
  return text.match(/\btotal\s*units?\s*[:;=.]?\s*(\d+(?:\.\d+)?)/i)?.[1] ?? "";
}
export function parseLine(line: string, term: string): Row | null {
  const clean = line
    .trim()
    .replace(/[–—−]/g, "-")
    .replace(/\s+/g, " ")
    .replace(/\b(?:I1|1)T-/gi, "IT-")
    .replace(/-\\(?=\d\d\b)/g, "-1");
  const m = clean.match(
    /\b([a-z]{2,6})\s*-\s*(\d{2,4}L?)\b|^(?:[a-z]\w{2,4} )?([a-z]{2,5})(\d{3}L?)\b/i,
  );
  if (
    !m &&
    !/^\w{3,5} \S+ .+\d\s*(?:am|pm) (?:MTh|TF|W|TTh|MWF)\b/i.test(clean)
  )
    return null;
  const code = m ? ((m[1] || m[3]) + "-" + (m[2] || m[4])).toUpperCase() : "";
  const rest = (
    m
      ? clean.slice((m.index || 0) + m[0].length)
      : clean.replace(/^\S+ \S+ /, "")
  )
    .trim()
    .replace(/(\d)[.:]\s*(am|pm)\b/gi, "$1 $2")
    .replace(/(\d)\.(\d\d)(?=\s*(?:-|am|pm))/gi, "$1:$2")
    .replace(/\b(\d{1,2}):(\d{1,2}):(\d\d)\s*(am|pm)/gi, "$1-$2:$3 $4")
    .replace(/-(\d{1,2})(\d\d)\s*(am|pm)/gi, "-$1:$2 $3");
  const result = {
    ...blankClass(term),
    code,
    title: rest,
    type: code.endsWith("L") ? "Lab" : "Lecture",
  } as Row;
  const parts = rest.match(
    /^(.*?)\s+(\d(?:\.\d+)?)\s+(?:(1)\s+)?(\d{1,2})(?::(\d\d))?\s*(am|pm)?\s*-\s*(\d{1,2})(?::(\d\d))?\s*(am|pm)\s+(MTH|MWF|TTH|TF|MW|WF|TH|MON|TUE|WED|THU|FRI|SAT|SUN|M|T|W|F|S)\b\s*(\S+)?\s*(.*)$/i,
  );
  if (!parts) return result;
  const [
    ,
    title,
    units,
    lab,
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
  result.title = title.trim().replace(/\|$/, "I");
  result.units = +units;
  if (lab) result.type = "Lab";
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
    !+h1 ||
    !+h2 ||
    +h1 > 12 ||
    +h2 > 12 ||
    Number(min1) > 59 ||
    Number(min2) > 59
  )
    return result;
  return {
    ...result,
    units: +units,
    start,
    end,
    days: days[pattern.toUpperCase()],
    room: room || "",
    instructor: tail
      .replace(/^~+\s*|[ _=-]+$/g, "")
      .replace(/^[A-Z]+\/?\d+\w*\s+/i, "")
      .trim(),
  };
}

// Keep printed order, including duplicate codes. A matching lecture title
// suggests a group, never a replacement for what was printed.
export function readEnrollment(text: string, term: string) {
  const rows = text
    .split(/\r?\n/)
    .map((line) => parseLine(line, term))
    .filter((r): r is Row => !!r);
  for (const r of rows) {
    if (r.type !== "Lab" || !r.title) continue;
    const lectures = rows.filter(
      (x) =>
        x.type === "Lecture" && x.title.toLowerCase() === r.title.toLowerCase(),
    );
    if (lectures.length !== 1) continue;
    const lecture = lectures[0],
      base = r.code.replace(/L$/, "");
    if (!lecture.code && base) lecture.group = base;
    else if (lecture.code !== base) r.group = lecture.code;
  }
  return rows;
}

const normalized = (code: string) => code.trim().toUpperCase();

// Compare only against the active semester. Keep the identity of updated
// classes so attendance, tasks and custom settings stay attached.
export function planImport(
  rows: Row[],
  saved: Row[],
  updates: Record<string, string>,
) {
  return rows.map((row, i) => {
    const code = normalized(row.code);
    const matches = saved.filter(
      (x) => code && x.term === row.term && normalized(x.code) === code,
    );
    const existing = matches.length === 1 ? matches[0] : undefined;
    const repeats = rows.flatMap((other, j) =>
      i !== j && code && normalized(other.code) === code ? [j + 1] : [],
    );
    const keep = !!existing && updates[row.id] !== existing.id;
    const issue = repeats.length
      ? "Also in row " + repeats.join(", ") + ". Check both codes."
      : matches.length > 1
        ? "Multiple saved classes use this code. Check Subjects."
        : !keep &&
            (!code ||
              !row.title.trim() ||
              !(row.units > 0) ||
              !row.days.length ||
              !row.start ||
              !row.end ||
              row.start >= row.end)
          ? "Check the code, title, units, days and times."
          : "";
    const value =
      keep || issue
        ? null
        : existing
          ? {
              ...existing,
              title: row.title.trim(),
              units: row.units,
              days: row.days,
              type: row.type,
              start: row.start,
              end: row.end,
              room: row.room?.trim() || existing.room,
              instructor: row.instructor?.trim() || existing.instructor,
              group: row.group?.trim().toUpperCase() || existing.group,
            }
          : { ...row, code, group: row.group?.trim().toUpperCase() || "" };
    return { existing, keep, issue, value, repeated: repeats.length > 0 };
  });
}
