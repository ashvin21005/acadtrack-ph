import type { Row } from "./model";
export function saveFile(data: BlobPart, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data]));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
export async function report(
  name: string,
  t: string,
  fields: string[],
  data: Row[],
  start: string,
  end: string,
) {
  const rows = [
      fields,
      ...data.map((r) => fields.map((f) => String(r[f] ?? ""))),
    ],
    base = "AcadTrack-" + name + "-" + start + "-" + end;
  if (t === "CSV")
    return saveFile(
      "\ufeff" +
        rows
          .map((r) =>
            r
              .map(
                (x) =>
                  '"' +
                  x.replace(/^([\s]*[=+@-])/, "'$1").replaceAll('"', '""') +
                  '"',
              )
              .join(","),
          )
          .join("\r\n"),
      base + ".csv",
    );
  if (t === "Excel") {
    const Excel = (await import("exceljs")).default,
      book = new Excel.Workbook(),
      s = book.addWorksheet(name);
    s.addRows(rows);
    s.getRow(1).font = { bold: true };
    s.columns.forEach((c) => (c.width = 22));
    saveFile((await book.xlsx.writeBuffer()) as ArrayBuffer, base + ".xlsx");
  } else {
    const { jsPDF } = await import("jspdf"),
      pdf = new jsPDF();
    let y = 20;
    pdf.setFontSize(15);
    pdf.text("AcadTrack PH / " + name, 15, y);
    pdf.setFontSize(10);
    pdf.text(start + " to " + end, 15, (y += 9));
    for (const row of rows.slice(1)) {
      for (const line of pdf.splitTextToSize(
        row.map((x, i) => fields[i] + ": " + x).join("   |   "),
        177,
      )) {
        if (y > 275) {
          pdf.addPage();
          y = 15;
        }
        pdf.text(line, 15, (y += 6));
      }
      y += 4;
    }
    pdf.save(base + ".pdf");
  }
}
