import PDFDocument from "pdfkit";

// built-in PDF fonts do not have the rupee symbol, so "Rs." is used
const money = (value) => `Rs. ${Number(value || 0).toLocaleString("en-IN")}`;

const formatDate = (value) =>
  new Date(value).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

export const buildInvoicePdf = ({ business, customer, invoice }) =>
  new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 40, compress: true });
    const chunks = [];

    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const left = 40;
    const right = 555;

    // ----- Business details (top left) -----
    doc.font("Helvetica-Bold").fontSize(18).fillColor("#141b5a")
      .text(business.businessName, left, 40);

    doc.font("Helvetica").fontSize(9).fillColor("#5a6478");
    if (business.username) doc.text(`Owner: ${business.username}`);
    if (business.mobile) doc.text(`Mobile: ${business.mobile}`);
    if (business.email) doc.text(`Email: ${business.email}`);
    if (business.address) doc.text(business.address);

    // ----- Invoice info (top right) -----
    doc.font("Helvetica-Bold").fontSize(20).fillColor("#4f46e5")
      .text("INVOICE", left, 40, { width: right - left, align: "right" });

    doc.font("Helvetica").fontSize(9).fillColor("#3c465a")
      .text(`Invoice No: ${invoice.invoiceNo}`, left, 66, { width: right - left, align: "right" })
      .text(`Date: ${formatDate(invoice.date)}`, { width: right - left, align: "right" });
    if (invoice.dueDate) {
      doc.text(`Due Date: ${formatDate(invoice.dueDate)}`, { width: right - left, align: "right" });
    }

    // ----- Customer -----
    let y = 135;
    doc.moveTo(left, y).lineTo(right, y).strokeColor("#e1e4f5").stroke();
    y += 12;

    doc.font("Helvetica-Bold").fontSize(10).fillColor("#141b5a").text("Bill To", left, y);
    doc.font("Helvetica").fontSize(9).fillColor("#3c465a");
    doc.text(customer.name, left, y + 15);
    if (customer.mobile) doc.text(`Mobile: ${customer.mobile}`);
    if (customer.address) doc.text(customer.address, { width: 260 });

    // ----- Items table -----
    y = Math.max(doc.y + 20, 215);
    const cols = { no: left + 8, item: left + 35, qty: 330, rate: 395, amount: 480 };

    doc.rect(left, y, right - left, 22).fill("#4f46e5");
    doc.font("Helvetica-Bold").fontSize(9).fillColor("#ffffff");
    doc.text("#", cols.no, y + 7);
    doc.text("Item", cols.item, y + 7);
    doc.text("Qty", cols.qty, y + 7, { width: 40, align: "center" });
    doc.text("Rate", cols.rate, y + 7, { width: 70, align: "right" });
    doc.text("Amount", cols.amount, y + 7, { width: 75 - 8, align: "right" });
    y += 22;

    doc.font("Helvetica").fontSize(9).fillColor("#334155");
    invoice.items.forEach((item, index) => {
      if (y > 740) {
        doc.addPage();
        y = 40;
      }
      if (index % 2 === 1) doc.rect(left, y, right - left, 22).fill("#f6f7ff");
      doc.fillColor("#334155");
      doc.text(String(index + 1), cols.no, y + 7);
      doc.text(item.product, cols.item, y + 7, { width: 250 });
      doc.text(String(item.qty), cols.qty, y + 7, { width: 40, align: "center" });
      doc.text(money(item.rate), cols.rate, y + 7, { width: 70, align: "right" });
      doc.text(money(item.amount), cols.amount, y + 7, { width: 67, align: "right" });
      y += 22;
    });

    // ----- Totals -----
    y += 14;
    if (y > 700) {
      doc.addPage();
      y = 40;
    }

    const row = (label, value, bold = false) => {
      doc.font(bold ? "Helvetica-Bold" : "Helvetica")
        .fontSize(bold ? 11 : 9)
        .fillColor(bold ? "#141b5a" : "#3c465a");
      doc.text(label, 380, y, { width: 90 });
      doc.text(value, 440, y, { width: 115, align: "right" });
      y += bold ? 20 : 16;
    };

    row("Subtotal", money(invoice.subtotal));
    row("Discount", `- ${money(invoice.discount)}`);
    doc.moveTo(380, y).lineTo(right, y).strokeColor("#e1e4f5").stroke();
    y += 6;
    row("Total", money(invoice.total), true);

    if (invoice.paymentStatus === "partial") {
      row("Paid", money(invoice.amountPaid));
      row("Balance Due", money(invoice.balance), true);
    }

    // ----- Payment status -----
    const colors = { paid: "#16a34a", partial: "#d97706", unpaid: "#e11d48" };
    doc.font("Helvetica-Bold").fontSize(10)
      .fillColor(colors[invoice.paymentStatus] || "#3c465a")
      .text(`Payment Status: ${invoice.paymentStatus.toUpperCase()}`, left, y - 40);

    if (invoice.notes) {
      doc.font("Helvetica").fontSize(9).fillColor("#5a6478")
        .text(`Notes: ${invoice.notes}`, left, y - 20, { width: 300 });
    }

    doc.font("Helvetica").fontSize(9).fillColor("#78829a")
      .text("Thank you for your business!", left, 790, { width: right - left, align: "center" });

    doc.end();
  });