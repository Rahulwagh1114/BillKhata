import PDFDocument from "pdfkit";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fontDir = path.join(__dirname, "../fonts");

const LABELS = {
  en: {
    invoice: "INVOICE", invoiceNo: "Invoice No", date: "Date", dueDate: "Due Date",
    owner: "Owner", mobile: "Mobile", email: "Email", billTo: "Bill To",
    item: "Item", qty: "Qty", rate: "Rate", amount: "Amount",
    subtotal: "Subtotal", discount: "Discount", total: "Total",
    paid: "Paid", balanceDue: "Balance Due", status: "Payment Status", notes: "Notes",
    statusValue: { paid: "PAID", partial: "PARTIAL", unpaid: "UNPAID" },
    thanks: "Thank you for your business!",
  },
  hi: {
    invoice: "बिल", invoiceNo: "बिल नं.", date: "दिनांक", dueDate: "देय तिथि",
    owner: "मालिक", mobile: "मोबाइल", email: "ईमेल", billTo: "ग्राहक",
    item: "वस्तु", qty: "मात्रा", rate: "दर", amount: "रकम",
    subtotal: "उप-योग", discount: "छूट", total: "कुल",
    paid: "चुकाया", balanceDue: "बकाया", status: "भुगतान स्थिति", notes: "टिप्पणी",
    statusValue: { paid: "चुकाया गया", partial: "आंशिक", unpaid: "बाकी" },
    thanks: "आपके व्यवसाय के लिए धन्यवाद!",
  },
  mr: {
    invoice: "बिल", invoiceNo: "बिल क्र.", date: "दिनांक", dueDate: "देय तारीख",
    owner: "मालक", mobile: "मोबाइल", email: "ईमेल", billTo: "ग्राहक",
    item: "वस्तू", qty: "संख्या", rate: "दर", amount: "रक्कम",
    subtotal: "उप-एकूण", discount: "सवलत", total: "एकूण",
    paid: "भरलेले", balanceDue: "बाकी", status: "पेमेंट स्थिती", notes: "टीप",
    statusValue: { paid: "भरले", partial: "अंशतः", unpaid: "बाकी" },
    thanks: "तुमच्या व्यवसायाबद्दल धन्यवाद!",
  },
};

// If the rupee symbol shows as a wrong character, keep "Rs."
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

    doc.registerFont("Deva", path.join(fontDir, "NotoSansDevanagari-Regular.ttf"));
    doc.registerFont("Deva-Bold", path.join(fontDir, "NotoSansDevanagari-Bold.ttf"));

    const L = LABELS[invoice.lang] || LABELS.en;

    const chunks = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const left = 40;
    const right = 555;

    // ----- Business details (top left) -----
    doc.font("Deva-Bold").fontSize(18).fillColor("#141b5a")
      .text(business.businessName, left, 40);

    doc.font("Deva").fontSize(9).fillColor("#5a6478");
    if (business.username) doc.text(`${L.owner}: ${business.username}`);
    if (business.mobile) doc.text(`${L.mobile}: ${business.mobile}`);
    if (business.email) doc.text(`${L.email}: ${business.email}`);
    if (business.address) doc.text(business.address);

    // ----- Invoice info (top right) -----
    doc.font("Deva-Bold").fontSize(20).fillColor("#4f46e5")
      .text(L.invoice, left, 40, { width: right - left, align: "right" });

    doc.font("Deva").fontSize(9).fillColor("#3c465a")
      .text(`${L.invoiceNo}: ${invoice.invoiceNo}`, left, 68, { width: right - left, align: "right" })
      .text(`${L.date}: ${formatDate(invoice.date)}`, { width: right - left, align: "right" });
    if (invoice.dueDate) {
      doc.text(`${L.dueDate}: ${formatDate(invoice.dueDate)}`, { width: right - left, align: "right" });
    }

    // ----- Customer -----
    let y = 135;
    doc.moveTo(left, y).lineTo(right, y).strokeColor("#e1e4f5").stroke();
    y += 12;

    doc.font("Deva-Bold").fontSize(10).fillColor("#141b5a").text(L.billTo, left, y);
    doc.font("Deva").fontSize(9).fillColor("#3c465a");
    doc.text(customer.name, left, y + 16);
    if (customer.mobile) doc.text(`${L.mobile}: ${customer.mobile}`);
    if (customer.address) doc.text(customer.address, { width: 260 });

    // ----- Items table -----
    y = Math.max(doc.y + 20, 215);
    const cols = { no: left + 8, item: left + 35, qty: 330, rate: 395, amount: 480 };

    doc.rect(left, y, right - left, 22).fill("#4f46e5");
    doc.font("Deva-Bold").fontSize(9).fillColor("#ffffff");
    doc.text("#", cols.no, y + 6);
    doc.text(L.item, cols.item, y + 6);
    doc.text(L.qty, cols.qty, y + 6, { width: 40, align: "center" });
    doc.text(L.rate, cols.rate, y + 6, { width: 70, align: "right" });
    doc.text(L.amount, cols.amount, y + 6, { width: 67, align: "right" });
    y += 22;

    doc.font("Deva").fontSize(9);
    invoice.items.forEach((item, index) => {
      if (y > 740) {
        doc.addPage();
        y = 40;
      }
      if (index % 2 === 1) doc.rect(left, y, right - left, 22).fill("#f6f7ff");
      doc.fillColor("#334155");
      doc.text(String(index + 1), cols.no, y + 6);
      doc.text(item.product, cols.item, y + 6, { width: 250 });
      doc.text(String(item.qty), cols.qty, y + 6, { width: 40, align: "center" });
      doc.text(money(item.rate), cols.rate, y + 6, { width: 70, align: "right" });
      doc.text(money(item.amount), cols.amount, y + 6, { width: 67, align: "right" });
      y += 22;
    });

    // ----- Totals -----
    y += 14;
    if (y > 680) {
      doc.addPage();
      y = 40;
    }
    const totalsTop = y;

    const row = (label, value, bold = false) => {
      doc.font(bold ? "Deva-Bold" : "Deva")
        .fontSize(bold ? 11 : 9)
        .fillColor(bold ? "#141b5a" : "#3c465a");
      doc.text(label, 380, y, { width: 90 });
      doc.text(value, 440, y, { width: 115, align: "right" });
      y += bold ? 20 : 16;
    };

    row(L.subtotal, money(invoice.subtotal));
    row(L.discount, `- ${money(invoice.discount)}`);
    doc.moveTo(380, y).lineTo(right, y).strokeColor("#e1e4f5").stroke();
    y += 6;
    row(L.total, money(invoice.total), true);

    if (invoice.paymentStatus === "partial") {
      row(L.paid, money(invoice.amountPaid));
      row(L.balanceDue, money(invoice.balance), true);
    }

    // ----- Payment status (left side, level with the totals) -----
    const colors = { paid: "#16a34a", partial: "#d97706", unpaid: "#e11d48" };
    doc.font("Deva-Bold").fontSize(10)
      .fillColor(colors[invoice.paymentStatus] || "#3c465a")
      .text(
        `${L.status}: ${L.statusValue[invoice.paymentStatus] || invoice.paymentStatus}`,
        left, totalsTop, { width: 300 }
      );

    if (invoice.notes) {
      doc.font("Deva").fontSize(9).fillColor("#5a6478")
        .text(`${L.notes}: ${invoice.notes}`, left, totalsTop + 22, { width: 300 });
    }

    // ----- Footer -----
    doc.font("Deva").fontSize(9).fillColor("#78829a")
      .text(L.thanks, left, 790, { width: right - left, align: "center" });

    doc.end();
  });