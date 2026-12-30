import { parseLine } from "./enrollment";
import { useState } from "react";
import { useApp, id, type Row, days } from "./model";
import { sample } from "./data";
async function recognize(file: File, note: (s: string) => void) {
  if (file.size > 12 * 1024 * 1024)
    throw Error("Use an image or PDF under 12 MB.");
  let worker: any;
  async function scan(image: File | HTMLCanvasElement) {
    if (!worker) {
      const { createWorker } = await import("tesseract.js");
      worker = await createWorker("eng", 1, {
        logger: (m) =>
          note(m.status + " " + Math.round(m.progress * 100) + "%"),
      });
    }
    return (await worker.recognize(image)).data.text;
  }
  try {
    if (file.type !== "application/pdf") return await scan(file);
    const pdf = await import("pdfjs-dist");
    pdf.GlobalWorkerOptions.workerSrc = (
      await import("pdfjs-dist/build/pdf.worker.min.mjs?url")
    ).default;
    const doc = await pdf.getDocument({ data: await file.arrayBuffer() })
      .promise;
    let text = "";
    for (let i = 1; i <= Math.min(doc.numPages, 4); i++) {
      const page = await doc.getPage(i),
        content = await page.getTextContent(),
        raw = content.items
          .map((x: any) => x.str + (x.hasEOL ? "\n" : " "))
          .join("");
      if (raw.trim().length > 50) text += raw + "\n";
      else {
        const canvas = document.createElement("canvas"),
          viewport = page.getViewport({
            scale: Math.min(2, 2200 / page.getViewport({ scale: 1 }).width),
          });
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        await page.render({ canvas, viewport }).promise;
        text += (await scan(canvas)) + "\n";
      }
    }
    return text;
  } finally {
    await worker?.terminate();
  }
}
export function Scan() {
  const a = useApp(),
    [list, L] = useState<Row[]>([]),
    [text, S] = useState(""),
    [msg, M] = useState(""),
    [busy, B] = useState(false);
  const all = sample(a.term.id);
  function parse(t: string) {
    const out: Row[] = [];
    for (const line of t.split("\n")) {
      const candidate = parseLine(line, a.term.id, all);
      if (candidate && !out.some((x) => x.code === candidate.code))
        out.push(candidate);
    }
    L(out);
    M(out.length + " possible classes. Check all fields before saving.");
  }
  return (
    <>
      <h2>Review enrollment</h2>
      <p>
        Read a photo or up to 4 PDF pages on this device. Review each field.
        Recognizable rows fill times, units, days and rooms. Missing details for
        known codes use the LNU sample timetable. Verify against your form
        before saving.
      </p>
      <input
        type="file"
        accept="image/*,.pdf"
        disabled={busy}
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          B(true);
          M("Reading…");
          try {
            const s = await recognize(f, M);
            S(s);
            parse(s);
          } catch (e: any) {
            M(e.message);
          } finally {
            B(false);
          }
        }}
      />
      <textarea
        placeholder="Or paste one course per line, e.g. IT-122L"
        value={text}
        onChange={(e) => S(e.target.value)}
      />
      <div className="line">
        <button onClick={() => parse(text)}>Read codes</button>
        <button onClick={() => L(all)}>Use sample LNU classes</button>
        <button onClick={() => a.open("class")}>Manual entry</button>
      </div>
      <p>{msg}</p>
      {list.map((r) => {
        function edit(key: string, v: any) {
          L(list.map((x) => (x === r ? { ...x, [key]: v } : x)));
        }
        return (
          <section key={r.id}>
            <div className="fields">
              {[
                "code",
                "title",
                "units",
                "start",
                "end",
                "instructor",
                "room",
              ].map((k) => (
                <label key={k}>
                  {k}
                  <input
                    type={
                      k === "units"
                        ? "number"
                        : ["start", "end"].includes(k)
                          ? "time"
                          : "text"
                    }
                    value={r[k] ?? ""}
                    onChange={(e) =>
                      edit(k, k === "units" ? +e.target.value : e.target.value)
                    }
                  />
                </label>
              ))}
              <select
                value={r.type}
                onChange={(e) => edit("type", e.target.value)}
              >
                <option>Lecture</option>
                <option>Lab</option>
              </select>
            </div>
            <div className="line">
              {days.map((d, i) => (
                <button
                  key={i}
                  className={r.days.includes(i) ? "active" : ""}
                  onClick={() =>
                    edit(
                      "days",
                      r.days.includes(i)
                        ? r.days.filter((n: number) => n !== i)
                        : [...r.days, i],
                    )
                  }
                >
                  {d}
                </button>
              ))}
              <button onClick={() => L(list.filter((x) => x !== r))}>
                Remove
              </button>
            </div>
          </section>
        );
      })}
      <footer>
        {list.length} classes · {list.reduce((s, t) => s + t.units, 0)} units
        <button
          className="primary"
          disabled={!list.length || busy}
          onClick={() => {
            const codes = [...list, ...a.classes].map((x) =>
              x.code.trim().toUpperCase(),
            );
            if (
              new Set(codes).size !== codes.length ||
              list.some(
                (x) =>
                  !x.title.trim() ||
                  !x.code.trim() ||
                  !x.days.length ||
                  x.units <= 0 ||
                  !x.start ||
                  x.start >= x.end,
              )
            ) {
              alert("Check duplicates, titles, units, meeting days and times.");
              return;
            }
            a.put(
              ...list.map((r) => ({ ...r, code: r.code.trim().toUpperCase() })),
            )
              .then(a.close)
              .catch(() => {});
          }}
        >
          Confirm subjects
        </button>
      </footer>
    </>
  );
}
