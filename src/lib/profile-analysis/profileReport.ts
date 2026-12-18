import jsPDF from "jspdf";

export function createProfileReport(title: string, clientName?: string) {
  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  pdf.setProperties({ title: `GoodCredit Hub | ${title}` });
  const margin = 15;
  const right = 195;
  let y = 0;

  function font(size: number, bold = false, green = false) {
    pdf.setFont("helvetica", bold ? "bold" : "normal");
    pdf.setFontSize(size);
    pdf.setTextColor(green ? "#166534" : "#1e293b");
  }

  function header() {
    font(10, true, true);
    pdf.text("GOODCREDIT HUB", margin, 15);
    font(9);
    pdf.text("Análise de perfil", right, 15, { align: "right" });
    font(17, true);
    pdf.text(title, margin, 24);
    pdf.setDrawColor("#cbd5e1");
    pdf.line(margin, 28, right, 28);
    y = 35;
  }
  header();
  if (clientName?.trim()) line("Cliente", clientName.trim());

  function ensure(height: number) {
    if (y + height <= 282) return;
    pdf.addPage();
    header();
  }

  function heading(label: string, page?: number, count = 1) {
    ensure(10 + count * 5.8);
    y += 3;
    pdf.setFillColor("#eef6f1");
    pdf.rect(margin, y - 4.5, right - margin, 7, "F");
    font(10, true, true);
    pdf.text(label, margin + 2, y);
    if (page) {
      font(8);
      pdf.text(`Documento original · pág. ${page}`, right - 2, y, { align: "right" });
    }
    y += 8;
  }

  function line(label: string, value: string) {
    font(9);
    const rows: string[] = pdf.splitTextToSize(value, 125);
    ensure(rows.length * 4 + 2);
    font(9, true);
    pdf.text(label, margin, y);
    font(9);
    pdf.text(rows, margin + 53, y);
    y += rows.length * 4 + 2;
  }

  function amount(label: string, value: string) {
    ensure(6);
    font(9);
    pdf.text(label, margin, y);
    font(9, true);
    pdf.text(value.replace(/\u00a0/g, " "), right, y, { align: "right" });
    y += 5.8;
  }

  function paragraph(value: string) {
    font(9);
    for (const row of pdf.splitTextToSize(value, right - margin)) {
      ensure(5);
      font(9);
      pdf.text(row, margin, y);
      y += 4.5;
    }
    y += 1.5;
  }

  function entry(title: string, details: string[]) {
    font(9, true);
    const titles: string[] = pdf.splitTextToSize(title, right - margin);
    font(9);
    const rows = details.flatMap((text): string[] => pdf.splitTextToSize(text, right - margin));
    // Keep each review with its credit when it fits on a single page.
    ensure(Math.min(247, (titles.length + rows.length) * 4.5 + 3));
    for (const [index, row] of [...titles, ...rows].entries()) {
      ensure(5);
      font(9, index < titles.length);
      pdf.text(row, margin, y);
      y += 4.5;
    }
    y += 3;
  }

  function table(columns: { title: string; width: number; right?: boolean }[], rows: string[][]) {
    function draw(cells: string[][], bold: boolean) {
      font(8.5, bold);
      let x = margin;
      columns.forEach((column, i) => {
        pdf.text(cells[i], column.right ? x + column.width - 1 : x + 1, y, {
          align: column.right ? "right" : "left",
        });
        x += column.width;
      });
    }

    let needsHeader = true;
    for (const row of rows) {
      font(8.5);
      const cells: string[][] = row.map((value, i) =>
        pdf.splitTextToSize(value.replace(/\u00a0/g, " "), columns[i].width - 2));
      const height = Math.max(...cells.map(c => c.length)) * 3.6 + 2.4;
      if (y + height + (needsHeader ? 7 : 0) > 282) {
        pdf.addPage();
        header();
        needsHeader = true;
      }
      if (needsHeader) {
        draw(columns.map(c => [c.title]), true);
        y += 7;
        needsHeader = false;
      }
      draw(cells, false);
      y += height;
      pdf.setDrawColor("#e2e8f0");
      pdf.line(margin, y - 4, right, y - 4);
    }
  }

  function finish() {
    const pages = pdf.getNumberOfPages();
    const date = new Date().toLocaleDateString("pt-BR");
    for (let i = 1; i <= pages; i++) {
      pdf.setPage(i);
      pdf.line(margin, 284, right, 284);
      font(8);
      pdf.text(`Relatório gerado em ${date}`, margin, 289);
      pdf.text(`Página ${i} de ${pages}`, right, 289, { align: "right" });
    }
    return pdf;
  }

  function newPage() {
    pdf.addPage();
    header();
  }

  return { heading, line, amount, paragraph, entry, table, newPage, finish };
}
