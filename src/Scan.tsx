import {
  planImport,
  blankClass,
  printedUnits,
  readEnrollment,
} from "./enrollment";
import { useState } from "react";
import { useApp, type Row, days, group } from "./model";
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
      await worker.setParameters({
        tessedit_pageseg_mode: "6",
        preserve_interword_spaces: "1",
      });
    }
    if (image instanceof File) {
      const bitmap = await createImageBitmap(image);
      try {
        const canvas = document.createElement("canvas");
        const scale = Math.min(
          bitmap.width > bitmap.height * 2 ? 3 : 2,
          3200 / Math.max(bitmap.width, bitmap.height),
        );
        canvas.width = bitmap.width * scale;
        canvas.height = bitmap.height * scale;
        const ctx = canvas.getContext("2d")!;
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.filter =
          scale === 3
            ? "grayscale(1) contrast(300%)"
            : "grayscale(1) contrast(180%)";
        ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        image = canvas;
      } finally {
        bitmap.close();
      }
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
        cells = content.items
          .filter((x: any) => x.str?.trim())
          .map((x: any) => ({
            x: x.transform[4],
            y: x.transform[5],
            text: x.str,
            height: x.height,
          }))
          .sort((a, b) => b.y - a.y);
      const lines: (typeof cells)[] = [];
      for (const cell of cells) {
        const last = lines.at(-1);
        if (
          last &&
          Math.abs(last[0].y - cell.y) <= Math.max(2, cell.height * 0.35)
        )
          last.push(cell);
        else lines.push([cell]);
      }
      const raw = lines
        .map((row) =>
          row
            .sort((a, b) => a.x - b.x)
            .map((x) => x.text)
            .join(" "),
        )
        .join("\n");
      if (readEnrollment(raw, "").some((x) => x.units > 0)) text += raw + "\n";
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
  const [expected, setExpected] = useState("");
  const [source, setSource] = useState<Record<string, string>>({});
  const units = list.reduce((sum, r) => sum + r.units, 0);
  const mismatch = !!expected && units !== Number(expected);
  const [updates, setUpdates] = useState<Record<string, string>>({});
  const plan = planImport(list, a.classes, updates);
  const changed = plan.flatMap((x) => (x.value ? [x.value] : []));
  const kept = plan.filter((x) => x.keep).length;
  const revised = plan.filter((x) => x.existing && x.value).length;
  const firstIssue = plan.findIndex((x) => x.issue);
  function jump(index: number) {
    document
      .getElementById("review-" + index)
      ?.scrollIntoView({ block: "center" });
  }
  function choose(r: Row, target: string) {
    setUpdates((old) => ({ ...old, [r.id]: target }));
  }
  function parse(t: string) {
    const out = readEnrollment(t, a.term.id);
    L(out);
    setExpected(printedUnits(t));
    setSource(Object.fromEntries(out.map((r) => [r.id, r.code])));
    M(
      out.length
        ? "Review codes, times and rooms against the original before saving."
        : "No rows found. Crop the image to the schedule or add a row below.",
    );
  }
  return (
    <>
      <h2>Review enrollment</h2>
      <p>Semester · {a.term.title}</p>
      <p>
        Upload a clear photo or up to four PDF pages. Include the total units.
        Scans stay on this device. Only confirmed classes are saved.
      </p>
      <input
        type="file"
        accept="image/*,.pdf"
        disabled={busy}
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          e.target.value = "";
          L([]);
          S("");
          setExpected("");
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
        disabled={busy}
        value={text}
        onChange={(e) => {
          S(e.target.value);
          L([]);
          M("");
          setExpected("");
        }}
      />
      <div className="line">
        <button disabled={busy} onClick={() => parse(text)}>
          Read codes
        </button>
        <button
          disabled={busy}
          onClick={() => {
            L(sample(a.term.id));
            S("");
            setExpected("");
            M("Sample timetable only");
          }}
        >
          Use sample LNU classes
        </button>
        <button onClick={() => a.open("class")}>Manual entry</button>
      </div>
      <p>{msg}</p>
      {!!list.length && (
        <>
          <strong>
            {new Set(list.map(group)).size} subjects · {list.length} classes ·{" "}
            {units} units
          </strong>
          <label>
            Printed total units
            <input
              id="review-total"
              type="number"
              min="0"
              step="any"
              placeholder="Enter the total on your form"
              value={expected}
              onChange={(e) => setExpected(e.target.value)}
            />
          </label>
          {mismatch && (
            <p role="alert">
              Rows add up to {units}, but the form says {expected}. Correct
              missing rows or units before saving.
            </p>
          )}
          {!expected && (
            <p>
              No total to compare. Check the number of rows and units manually.
            </p>
          )}
          <p>
            {changed.length - revised} new · {kept} kept · {revised} updates
          </p>
          {kept > 0 && (
            <p>
              Matching classes in this semester stay unchanged. Choose “Update
              class” on a row to use its uploaded details.
            </p>
          )}
          {firstIssue >= 0 && (
            <div className="line">
              Review
              {plan.map(
                (x, i) =>
                  x.issue && (
                    <button key={i} onClick={() => jump(i)}>
                      Row {i + 1}
                    </button>
                  ),
              )}
            </div>
          )}
        </>
      )}
      {list.map((r, index) => {
        const { existing, keep, issue, repeated } = plan[index];
        function edit(key: string, v: any) {
          if (key === "code") choose(r, "");
          L(list.map((x) => (x === r ? { ...x, [key]: v } : x)));
        }
        return (
          <section key={r.id}>
            <strong id={"review-" + index}>
              Row {index + 1} · {r.code || "Check code"}
            </strong>
            {source[r.id] && source[r.id] !== r.code && (
              <p>Scanned as {source[r.id]}</p>
            )}
            {issue && <p role="alert">{issue}</p>}
            {existing && !repeated && (
              <div>
                <p>
                  Saved · {existing.title} · {existing.units} units
                  <br />
                  {existing.days.map((d: number) => days[d]).join(" / ")} ·{" "}
                  {existing.start}–{existing.end} · {existing.room}{" "}
                  {existing.instructor}
                </p>
                <div className="line">
                  <button
                    className={keep ? "active" : ""}
                    aria-pressed={keep}
                    onClick={() => choose(r, "")}
                  >
                    Keep saved
                  </button>
                  <button
                    className={!keep ? "active" : ""}
                    aria-pressed={!keep}
                    onClick={() => choose(r, existing.id)}
                  >
                    Update class
                  </button>
                </div>
                <p>
                  {keep
                    ? "Uploaded details below will be skipped."
                    : "Uploaded details below will update this class."}
                </p>
              </div>
            )}
            {r.group && !r.code && r.type === "Lecture" && (
              <p>
                Check the missing code against the matching lab.{" "}
                <button onClick={() => edit("code", r.group)}>
                  Use {r.group}
                </button>
              </p>
            )}
            {r.group && r.type === "Lab" && r.code !== r.group + "L" && (
              <p>
                Verify this lab against the photo. A lecture with the same title
                suggests group {r.group}.{" "}
                <button onClick={() => edit("code", r.group + "L")}>
                  Use {r.group}L
                </button>
              </p>
            )}
            <div className="fields">
              {[
                "code",
                "title",
                "group",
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
      <button
        disabled={busy}
        onClick={() => L([...list, blankClass(a.term.id)])}
      >
        Add missing row
      </button>
      <footer>
        <span>
          {list.length} classes · {units} units
        </span>
        <button
          className="primary"
          disabled={!list.length || busy}
          onClick={async () => {
            if (mismatch) {
              document.getElementById("review-total")?.focus();
              return;
            }
            if (firstIssue >= 0) {
              jump(firstIssue);
              return;
            }
            if (!changed.length) {
              a.close();
              return;
            }
            B(true);
            try {
              await a.put(...changed);
              a.close();
            } catch (e: any) {
              alert(e.message);
            } finally {
              B(false);
            }
          }}
        >
          {mismatch
            ? "Check total"
            : firstIssue >= 0
              ? "Review row " + (firstIssue + 1)
              : !changed.length
                ? "Done"
                : revised
                  ? "Save changes"
                  : "Confirm subjects"}
        </button>
      </footer>
    </>
  );
}
