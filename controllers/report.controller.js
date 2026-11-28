import Expense from "../models/expense.model.js";
import PDFDocument from "pdfkit";
import ExcelJS from "exceljs";

// ─── Helper to parse YYYY-MM-DD string as local date ─────
function parseLocalDate(dateStr) {
  if (!dateStr) return null;
  const parts = dateStr.split("-").map(Number);
  if (parts.length !== 3) return null;
  const [y, m, d] = parts;
  return new Date(y, m - 1, d); // local midnight
}

// ─── Helper to build breakdown from expenses array ────────
function buildBreakdowns(expenses) {
  const categoryMap = {};
  const paymentMap = {};

  expenses.forEach((exp) => {
    // Category aggregation
    if (!categoryMap[exp.category]) {
      categoryMap[exp.category] = { total: 0, count: 0 };
    }
    categoryMap[exp.category].total += exp.amount;
    categoryMap[exp.category].count += 1;

    // Payment method aggregation
    if (!paymentMap[exp.payment_method]) {
      paymentMap[exp.payment_method] = { total: 0, count: 0 };
    }
    paymentMap[exp.payment_method].total += exp.amount;
    paymentMap[exp.payment_method].count += 1;
  });

  const categoryBreakdown = Object.entries(categoryMap)
    .map(([key, val]) => ({ _id: key, total: val.total, count: val.count }))
    .sort((a, b) => b.total - a.total);

  const paymentBreakdown = Object.entries(paymentMap)
    .map(([key, val]) => ({ _id: key, total: val.total, count: val.count }))
    .sort((a, b) => b.total - a.total);

  return { categoryBreakdown, paymentBreakdown };
}

// ─── Helper to get date range ─────────────────────────────
function getDateRange(range, from_date, to_date) {
  const now = new Date();
  let start, end;

  switch (range) {
    case "today":
      start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      end = new Date(start.getTime() + 86400000);
      break;
    case "week":
      start = new Date(now);
      start.setDate(now.getDate() - now.getDay());
      start.setHours(0, 0, 0, 0);
      end = new Date(start.getTime() + 7 * 86400000);
      break;
    case "month":
      start = new Date(now.getFullYear(), now.getMonth(), 1);
      end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
      break;
    case "quarter":
      const quarter = Math.floor(now.getMonth() / 3);
      start = new Date(now.getFullYear(), quarter * 3, 1);
      end = new Date(now.getFullYear(), (quarter + 1) * 3, 1);
      break;
    case "halfyear":
      const half = Math.floor(now.getMonth() / 6);
      start = new Date(now.getFullYear(), half * 6, 1);
      end = new Date(now.getFullYear(), (half + 1) * 6, 1);
      break;
    case "year":
      start = new Date(now.getFullYear(), 0, 1);
      end = new Date(now.getFullYear() + 1, 0, 1);
      break;
    case "custom":
      start = parseLocalDate(from_date) || new Date(now.getFullYear(), now.getMonth(), 1);
      end = parseLocalDate(to_date) || new Date();
      if (to_date) {
        end.setDate(end.getDate() + 1);
      }
      break;
    default:
      start = new Date(now.getFullYear(), now.getMonth(), 1);
      end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  }

  return { start, end };
}

// ─── Fetch report data ────────────────────────────────────
async function getReportData(userId, range, from_date, to_date) {
  const { start, end } = getDateRange(range, from_date, to_date);

  // Single query to get all expenses - Mongoose auto-casts userId in find()
  const expenses = await Expense.find({
    userId,
    expense_date: { $gte: start, $lt: end },
  })
    .sort({ expense_date: -1 })
    .lean();

  // Build breakdowns from the expenses array (avoids aggregate casting issues)
  const { categoryBreakdown, paymentBreakdown } = buildBreakdowns(expenses);

  const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);
  const totalCount = expenses.length;

  return {
    start,
    end,
    expenses,
    totalExpenses,
    totalCount,
    categoryBreakdown,
    paymentBreakdown,
    range,
    from_date: from_date || "",
    to_date: to_date || "",
  };
}

// ─── Render Report Page ───────────────────────────────────
export const reportView = async (req, res) => {
  try {
    if (!req.user) {
      return res.redirect("/auth/login");
    }

    const userId = req.user.id;
    const { range, from_date, to_date } = req.query;

    let reportData = null;
    if (range) {
      reportData = await getReportData(userId, range, from_date, to_date);
    }

    res.render("reports/list", {
      title: "Reports | Expense Tracker",
      pageTitle: "Reports",
      report: reportData,
      query: req.query,
    });
  } catch (error) {
    console.error("Report view error:", error);
    res.status(500).send("Internal Server Error");
  }
};

// ─── Download PDF Report ──────────────────────────────────
export const downloadPDF = async (req, res) => {
  try {
    if (!req.user) {
      return res.redirect("/auth/login");
    }

    const userId = req.user.id;
    const { range, from_date, to_date } = req.query;
    const data = await getReportData(userId, range, from_date, to_date);

    const doc = new PDFDocument({ margin: 40, size: "A4" });
    let pageNum = 1;

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename=report_${range || "custom"}.pdf`);
    doc.pipe(res);

    // ─── Helper to draw a progress bar ───────────────────
    function drawProgressBar(x, y, width, pct, color) {
      doc.roundedRect(x, y, width, 8, 4).fill("#e9ecef");
      if (pct > 0) {
        doc.roundedRect(x, y, Math.min(width * (pct / 100), width), 8, 4).fill(color);
      }
    }

    // ─── Helper to draw section title ────────────────────
    function drawSectionTitle(title, y) {
      doc.roundedRect(40, y, 520, 28, 4).fill("#212529");
      doc.fillColor("#fff").fontSize(12).font("Helvetica-Bold");
      doc.text(title, 50, y + 6);
      doc.fillColor("#212529");
      return y + 36;
    }

    // ─── Helper to add page number footer ────────────────
    function addFooter() {
      doc.fontSize(8).font("Helvetica").fillColor("#adb5bd");
      doc.text(`Page ${pageNum} | Generated by Expense Tracker`, 40, 805, { align: "center" });
      pageNum++;
    }

    // ══════════════════════════════════════════════════════
    //  COVER / HEADER SECTION
    // ══════════════════════════════════════════════════════

    // Dark header banner
    doc.roundedRect(40, 40, 520, 120, 10).fill("#1a1a2e");
    doc.fillColor("#fff");
    doc.fontSize(28).font("Helvetica-Bold").text("EXPENSE REPORT", 60, 60);
    doc.fontSize(11).font("Helvetica").fillColor("#adb5bd")
      .text(`Period: ${data.start.toLocaleDateString()}  →  ${data.end.toLocaleDateString()}`, 60, 98);
    doc.fontSize(9).fillColor("#6c757d")
      .text(`Generated: ${new Date().toLocaleString()}`, 60, 118);
    doc.fillColor("#212529");

    // Summary metric cards
    const cardY = 180;
    const cardW = 160;
    const cardH = 80;
    const cardGap = 20;

    const metrics = [
      { label: "Total Expenses", value: `₹${data.totalExpenses.toFixed(2)}`, color: "#e74c3c", bg: "#fdf0ef" },
      { label: "Transactions", value: `${data.totalCount}`, color: "#3498db", bg: "#eef6fb" },
      { label: "Avg / Transaction", value: `₹${data.totalCount > 0 ? (data.totalExpenses / data.totalCount).toFixed(2) : "0.00"}`, color: "#27ae60", bg: "#eefaf3" },
    ];

    metrics.forEach((m, i) => {
      const cx = 40 + i * (cardW + cardGap);
      doc.roundedRect(cx, cardY, cardW, cardH, 8).fill(m.bg);
      doc.fillColor(m.color).fontSize(9).font("Helvetica-Bold").text(m.label.toUpperCase(), cx + 12, cardY + 12);
      doc.fontSize(16).font("Helvetica-Bold").text(m.value, cx + 12, cardY + 34);
      // Bottom accent line
      doc.rect(cx + 12, cardY + cardH - 4, cardW - 24, 3).fill(m.color);
    });

    doc.fillColor("#212529");
    let yPos = cardY + cardH + 30;

    // ══════════════════════════════════════════════════════
    //  CATEGORY BREAKDOWN
    // ══════════════════════════════════════════════════════
    if (data.categoryBreakdown.length > 0) {
      if (yPos > 700) { doc.addPage(); yPos = 50; addFooter(); }
      yPos = drawSectionTitle("EXPENSES BY CATEGORY", yPos);

      data.categoryBreakdown.forEach((cat, idx) => {
        const pct = data.totalExpenses > 0 ? ((cat.total / data.totalExpenses) * 100) : 0;
        if (yPos > 760) { doc.addPage(); yPos = 50; addFooter(); }

        // Alternating row background
        if (idx % 2 === 0) {
          doc.rect(40, yPos, 520, 28).fill("#f8f9fa");
        }

        // Category name badge
        doc.roundedRect(45, yPos + 4, 100, 20, 10).fill("#eef6fb");
        doc.fillColor("#3498db").fontSize(9).font("Helvetica-Bold").text(cat._id, 50, yPos + 8, { width: 90 });

        // Amount
        doc.fillColor("#333").fontSize(9).font("Helvetica-Bold")
          .text(`₹${cat.total.toFixed(2)}`, 160, yPos + 8, { width: 90 });

        // Progress bar
        drawProgressBar(260, yPos + 10, 150, pct, "#3498db");

        // Percentage and count
        doc.fillColor("#666").fontSize(9).font("Helvetica")
          .text(`${pct.toFixed(1)}%  (${cat.count} txns)`, 420, yPos + 8);

        yPos += 30;
      });
      yPos += 14;
    }

    // ══════════════════════════════════════════════════════
    //  PAYMENT METHOD BREAKDOWN
    // ══════════════════════════════════════════════════════
    if (data.paymentBreakdown.length > 0) {
      if (yPos > 720) { doc.addPage(); yPos = 50; addFooter(); }
      yPos = drawSectionTitle("EXPENSES BY PAYMENT METHOD", yPos);

      data.paymentBreakdown.forEach((pm, idx) => {
        const pct = data.totalExpenses > 0 ? ((pm.total / data.totalExpenses) * 100) : 0;
        if (yPos > 760) { doc.addPage(); yPos = 50; addFooter(); }

        if (idx % 2 === 0) {
          doc.rect(40, yPos, 520, 28).fill("#f8f9fa");
        }

        // Method badge
        doc.roundedRect(45, yPos + 4, 110, 20, 10).fill("#eefaf3");
        doc.fillColor("#27ae60").fontSize(9).font("Helvetica-Bold").text(pm._id, 50, yPos + 8, { width: 100 });

        // Amount
        doc.fillColor("#333").fontSize(9).font("Helvetica-Bold")
          .text(`₹${pm.total.toFixed(2)}`, 180, yPos + 8, { width: 90 });

        // Progress bar
        drawProgressBar(290, yPos + 10, 130, pct, "#27ae60");

        // Count
        doc.fillColor("#666").fontSize(9).font("Helvetica")
          .text(`${pm.count} transactions`, 430, yPos + 8);

        yPos += 30;
      });
      yPos += 14;
    }

    // ══════════════════════════════════════════════════════
    //  TRANSACTION DETAILS TABLE
    // ══════════════════════════════════════════════════════
    if (data.expenses.length > 0) {
      if (yPos > 720) { doc.addPage(); yPos = 50; addFooter(); }
      yPos = drawSectionTitle("TRANSACTION DETAILS", yPos);

      // Table columns
      const cols = { date: 45, title: 125, category: 225, payment: 310, amount: 410 };
      const tableW = 520;

      // Table header
      doc.roundedRect(40, yPos, tableW, 22, 4).fill("#343a40");
      doc.fillColor("#fff").fontSize(8).font("Helvetica-Bold");
      doc.text("DATE", cols.date, yPos + 6);
      doc.text("TITLE", cols.title, yPos + 6);
      doc.text("CATEGORY", cols.category, yPos + 6);
      doc.text("PAYMENT", cols.payment, yPos + 6);
      doc.text("AMOUNT", cols.amount, yPos + 6);
      doc.fillColor("#333");
      yPos += 28;

      data.expenses.forEach((exp, idx) => {
        if (yPos > 760) {
          addFooter();
          doc.addPage();
          yPos = 50;

          // Re-draw header on new page
          doc.roundedRect(40, yPos, tableW, 22, 4).fill("#343a40");
          doc.fillColor("#fff").fontSize(8).font("Helvetica-Bold");
          doc.text("DATE", cols.date, yPos + 6);
          doc.text("TITLE", cols.title, yPos + 6);
          doc.text("CATEGORY", cols.category, yPos + 6);
          doc.text("PAYMENT", cols.payment, yPos + 6);
          doc.text("AMOUNT", cols.amount, yPos + 6);
          doc.fillColor("#333");
          yPos += 28;
        }

        // Alternating row
        if (idx % 2 === 0) {
          doc.rect(40, yPos - 2, tableW, 22).fill("#f8f9fa");
        }

        doc.fontSize(8).font("Helvetica").fillColor("#333");
        doc.text(new Date(exp.expense_date).toLocaleDateString(), cols.date, yPos + 2);
        doc.text(exp.title.substring(0, 22), cols.title, yPos + 2);

        // Category badge
        doc.roundedRect(cols.category - 2, yPos, exp.category.length * 5 + 16, 16, 8).fill("#eef6fb");
        doc.fillColor("#3498db").fontSize(7).font("Helvetica-Bold").text(exp.category, cols.category, yPos + 3);
        doc.fillColor("#333");

        doc.text(exp.payment_method, cols.payment, yPos + 2);
        doc.font("Helvetica-Bold").fillColor("#e74c3c").text(`₹${exp.amount.toFixed(2)}`, cols.amount, yPos + 2);
        doc.fillColor("#333");

        yPos += 22;
      });
    }

    // ─── Final Footer ────────────────────────────────────
    addFooter();
    doc.end();
  } catch (error) {
    console.error("PDF download error:", error);
    res.status(500).send("Internal Server Error");
  }
};

// ─── Color palette for Excel ──────────────────────────────
const XLSX_COLORS = {
  darkBg: "FF1a1a2e",
  headerBg: "FF343a40",
  accentBg: "FFeef6fb",
  accentGreen: "FFeefaf3",
  red: "FFe74c3c",
  blue: "FF3498db",
  green: "FF27ae60",
  white: "FFFFFFFF",
  lightGray: "FFF8F9FA",
  borderGray: "FFDEE2E6",
};

// ─── Styling helpers for Excel ────────────────────────────
function styleRow(row, options = {}) {
  const { font, fill, alignment, border } = options;
  if (font) {
    row.eachCell((cell) => {
      cell.font = { ...cell.font, ...font };
    });
  }
  if (fill) {
    row.eachCell((cell) => {
      cell.fill = fill;
    });
  }
  if (alignment) {
    row.eachCell((cell) => {
      cell.alignment = { ...cell.alignment, ...alignment };
    });
  }
  if (border) {
    row.eachCell((cell) => {
      cell.border = border;
    });
  }
}

function addHeaderStyle(sheet, rowNum) {
  const row = sheet.getRow(rowNum);
  row.height = 24;
  styleRow(row, {
    font: { bold: true, color: { argb: XLSX_COLORS.white }, size: 10 },
    fill: { type: "pattern", pattern: "solid", fgColor: { argb: XLSX_COLORS.headerBg } },
    alignment: { vertical: "middle", horizontal: "center" },
  });
}

// ─── Download Excel Report ────────────────────────────────
export const downloadExcel = async (req, res) => {
  try {
    if (!req.user) {
      return res.redirect("/auth/login");
    }

    const userId = req.user.id;
    const { range, from_date, to_date } = req.query;
    const data = await getReportData(userId, range, from_date, to_date);

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "Expense Tracker";
    workbook.created = new Date();

    // ══════════════════════════════════════════════════════════
    //  SHEET 1: SUMMARY
    // ══════════════════════════════════════════════════════════
    const summarySheet = workbook.addWorksheet("Summary");

    // ── Title Row ──
    summarySheet.mergeCells("A1:D1");
    const titleRow = summarySheet.getRow(1);
    titleRow.getCell(1).value = "EXPENSE REPORT";
    titleRow.height = 36;
    styleRow(titleRow, {
      font: { bold: true, size: 18, color: { argb: XLSX_COLORS.white } },
      fill: { type: "pattern", pattern: "solid", fgColor: { argb: XLSX_COLORS.darkBg } },
      alignment: { vertical: "middle", horizontal: "center" },
    });

    // ── Period Row ──
    summarySheet.mergeCells("A2:D2");
    const periodRow = summarySheet.getRow(2);
    periodRow.getCell(1).value = `Period: ${data.start.toLocaleDateString()}  →  ${data.end.toLocaleDateString()}`;
    periodRow.height = 22;
    styleRow(periodRow, {
      font: { color: { argb: XLSX_COLORS.white } },
      fill: { type: "pattern", pattern: "solid", fgColor: { argb: "FF16213e" } },
      alignment: { vertical: "middle", horizontal: "center" },
    });

    // ── Spacer ──
    summarySheet.addRow([]);

    // ── Section: Key Metrics ──
    summarySheet.mergeCells("A4:D4");
    const metricsTitle = summarySheet.getRow(4);
    metricsTitle.getCell(1).value = "KEY METRICS";
    metricsTitle.height = 26;
    styleRow(metricsTitle, {
      font: { bold: true, size: 12, color: { argb: XLSX_COLORS.darkBg } },
      fill: { type: "pattern", pattern: "solid", fgColor: { argb: "FFE9ECEF" } },
      alignment: { vertical: "middle" },
    });

    // Metrics data
    summarySheet.getColumn(1).width = 30;
    summarySheet.getColumn(2).width = 22;
    summarySheet.getColumn(3).width = 18;
    summarySheet.getColumn(4).width = 16;

    const metricsData = [
      ["Total Expenses", `₹${data.totalExpenses.toFixed(2)}`, "", ""],
      ["Total Transactions", data.totalCount, "", ""],
      ["Average per Transaction", `₹${data.totalCount > 0 ? (data.totalExpenses / data.totalCount).toFixed(2) : "0.00"}`, "", ""],
    ];

    metricsData.forEach((rowData, i) => {
      const row = summarySheet.addRow(rowData);
      row.height = 24;
      styleRow(row, {
        font: { bold: true, size: 11, color: { argb: i === 0 ? XLSX_COLORS.red : i === 1 ? XLSX_COLORS.blue : XLSX_COLORS.green } },
        fill: { type: "pattern", pattern: "solid", fgColor: { argb: XLSX_COLORS.lightGray } },
        alignment: { vertical: "middle" },
      });
    });

    // ── Spacer ──
    summarySheet.addRow([]);

    // ── Section: Category Breakdown ──
    if (data.categoryBreakdown.length > 0) {
      const catTitleRowNum = summarySheet.lastRow.number + 1;
      summarySheet.mergeCells(`A${catTitleRowNum}:D${catTitleRowNum}`);
      const catTitle = summarySheet.getRow(catTitleRowNum);
      catTitle.getCell(1).value = "EXPENSES BY CATEGORY";
      catTitle.height = 26;
      styleRow(catTitle, {
        font: { bold: true, size: 12, color: { argb: XLSX_COLORS.darkBg } },
        fill: { type: "pattern", pattern: "solid", fgColor: { argb: "FFE9ECEF" } },
        alignment: { vertical: "middle" },
      });

      // Category header
      const catHeaderRowNum = catTitleRowNum + 1;
      const catHeader = summarySheet.getRow(catHeaderRowNum);
      catHeader.getCell(1).value = "Category";
      catHeader.getCell(2).value = "Amount";
      catHeader.getCell(3).value = "Percentage";
      catHeader.getCell(4).value = "Transactions";
      addHeaderStyle(summarySheet, catHeaderRowNum);

      // Category data rows
      data.categoryBreakdown.forEach((cat, idx) => {
        const pct = data.totalExpenses > 0 ? ((cat.total / data.totalExpenses) * 100).toFixed(1) : "0.0";
        const row = summarySheet.addRow([cat._id, `₹${cat.total.toFixed(2)}`, `${pct}%`, cat.count]);
        row.height = 22;
        styleRow(row, {
          fill: { type: "pattern", pattern: "solid", fgColor: { argb: idx % 2 === 0 ? XLSX_COLORS.accentBg : XLSX_COLORS.white } },
          alignment: { vertical: "middle" },
        });
        row.getCell(1).font = { bold: true, color: { argb: XLSX_COLORS.blue } };
        row.getCell(2).font = { bold: true };
      });
    }

    // ── Spacer ──
    summarySheet.addRow([]);

    // ── Section: Payment Method Breakdown ──
    if (data.paymentBreakdown.length > 0) {
      const pmTitleRowNum = summarySheet.lastRow.number + 1;
      summarySheet.mergeCells(`A${pmTitleRowNum}:D${pmTitleRowNum}`);
      const pmTitle = summarySheet.getRow(pmTitleRowNum);
      pmTitle.getCell(1).value = "EXPENSES BY PAYMENT METHOD";
      pmTitle.height = 26;
      styleRow(pmTitle, {
        font: { bold: true, size: 12, color: { argb: XLSX_COLORS.darkBg } },
        fill: { type: "pattern", pattern: "solid", fgColor: { argb: "FFE9ECEF" } },
        alignment: { vertical: "middle" },
      });

      // Payment method header
      const pmHeaderRowNum = pmTitleRowNum + 1;
      const pmHeader = summarySheet.getRow(pmHeaderRowNum);
      pmHeader.getCell(1).value = "Method";
      pmHeader.getCell(2).value = "Amount";
      pmHeader.getCell(3).value = "Transactions";
      pmHeader.getCell(4).value = "";
      addHeaderStyle(summarySheet, pmHeaderRowNum);

      // Payment method data rows
      data.paymentBreakdown.forEach((pm, idx) => {
        const row = summarySheet.addRow([pm._id, `₹${pm.total.toFixed(2)}`, pm.count, ""]);
        row.height = 22;
        styleRow(row, {
          fill: { type: "pattern", pattern: "solid", fgColor: { argb: idx % 2 === 0 ? XLSX_COLORS.accentGreen : XLSX_COLORS.white } },
          alignment: { vertical: "middle" },
        });
        row.getCell(1).font = { bold: true, color: { argb: XLSX_COLORS.green } };
        row.getCell(2).font = { bold: true };
      });
    }

    // ══════════════════════════════════════════════════════════
    //  SHEET 2: TRANSACTIONS
    // ══════════════════════════════════════════════════════════
    const txnSheet = workbook.addWorksheet("Transactions");

    // ── Title Row ──
    txnSheet.mergeCells("A1:F1");
    const txnTitle = txnSheet.getRow(1);
    txnTitle.getCell(1).value = "TRANSACTION DETAILS";
    txnTitle.height = 36;
    styleRow(txnTitle, {
      font: { bold: true, size: 16, color: { argb: XLSX_COLORS.white } },
      fill: { type: "pattern", pattern: "solid", fgColor: { argb: XLSX_COLORS.darkBg } },
      alignment: { vertical: "middle", horizontal: "center" },
    });

    // ── Column widths ──
    txnSheet.getColumn(1).width = 16;  // Date
    txnSheet.getColumn(2).width = 28;  // Title
    txnSheet.getColumn(3).width = 16;  // Category
    txnSheet.getColumn(4).width = 18;  // Payment
    txnSheet.getColumn(5).width = 14;  // Amount
    txnSheet.getColumn(6).width = 38;  // Description

    // ── Header Row ──
    const txnHeaderRowNum = 2;
    const txnHeader = txnSheet.getRow(txnHeaderRowNum);
    txnHeader.getCell(1).value = "Date";
    txnHeader.getCell(2).value = "Title";
    txnHeader.getCell(3).value = "Category";
    txnHeader.getCell(4).value = "Payment Method";
    txnHeader.getCell(5).value = "Amount";
    txnHeader.getCell(6).value = "Description";
    addHeaderStyle(txnSheet, txnHeaderRowNum);

    // ── Data Rows ──
    data.expenses.forEach((exp, idx) => {
      const row = txnSheet.addRow([
        new Date(exp.expense_date).toLocaleDateString(),
        exp.title,
        exp.category,
        exp.payment_method,
        exp.amount,
        exp.description || "",
      ]);
      row.height = 22;

      // Alternating row background
      styleRow(row, {
        fill: { type: "pattern", pattern: "solid", fgColor: { argb: idx % 2 === 0 ? XLSX_COLORS.lightGray : XLSX_COLORS.white } },
        alignment: { vertical: "middle" },
      });

      // Style amount column (red, bold)
      row.getCell(5).font = { bold: true, color: { argb: XLSX_COLORS.red } };
      row.getCell(5).numFmt = '₹#,##0.00';

      // Style category cell
      row.getCell(3).font = { color: { argb: XLSX_COLORS.blue } };
    });

    // ── Write to response ──
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", `attachment; filename=report_${range || "custom"}.xlsx`);

    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    console.error("Excel download error:", error);
    res.status(500).send("Internal Server Error");
  }
};

