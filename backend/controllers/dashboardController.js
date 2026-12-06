import mongoose from "mongoose";
import Invoice from "../models/invoiceModel.js";

const round2 = (n) => Math.round(n * 100) / 100;

// Render runs in UTC, so month boundaries are calculated in Indian time (IST = UTC+5:30)
const IST_OFFSET_MS = 330 * 60 * 1000;
const monthStart = (year, month) =>
  new Date(Date.UTC(year, month, 1) - IST_OFFSET_MS);

// sales, received and invoice count for one date range
const totalsFor = async (owner, from, to) => {
  const [result] = await Invoice.aggregate([
    { $match: { owner, createdAt: { $gte: from, $lt: to } } },
    {
      $group: {
        _id: null,
        sales: { $sum: "$totalAmount" },
        received: { $sum: "$amountPaid" },
        invoices: { $sum: 1 },
      },
    },
  ]);

  const sales = result?.sales || 0;
  const received = result?.received || 0;

  return {
    sales: round2(sales),
    received: round2(received),
    pending: round2(sales - received),
    invoices: result?.invoices || 0,
  };
};

// one entry per day of the month, days without invoices are 0
const dailySales = async (owner, from, to, daysInMonth) => {
  const rows = await Invoice.aggregate([
    { $match: { owner, createdAt: { $gte: from, $lt: to } } },
    {
      $group: {
        _id: { $dayOfMonth: { date: "$createdAt", timezone: "Asia/Kolkata" } },
        sales: { $sum: "$totalAmount" },
      },
    },
  ]);

  const byDay = new Map(rows.map((r) => [r._id, r.sales]));

  return Array.from({ length: daysInMonth }, (_, i) => ({
    label: String(i + 1),
    sales: round2(byDay.get(i + 1) || 0),
  }));
};

const change = (current, previous) => {
  if (previous === 0) return current > 0 ? 100 : 0;
  return round2(((current - previous) / previous) * 100);
};

// GET /dashboard/stats?month=0-11&year=2026
export const getDashboardStats = async (req, res) => {
  try {
    const owner = new mongoose.Types.ObjectId(req.businessLoginId);

    // default: current month in IST
    const nowIst = new Date(Date.now() + IST_OFFSET_MS);
    const month = req.query.month !== undefined ? Number(req.query.month) : nowIst.getUTCMonth();
    const year = req.query.year !== undefined ? Number(req.query.year) : nowIst.getUTCFullYear();

    if (!Number.isInteger(month) || month < 0 || month > 11 || !Number.isInteger(year)) {
      return res.status(400).json({ error: "Invalid month or year" });
    }

    const from = monthStart(year, month);
    const to = monthStart(year, month + 1);
    const prevFrom = monthStart(year, month - 1);
    const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();

    const [current, previous, daily] = await Promise.all([
      totalsFor(owner, from, to),
      totalsFor(owner, prevFrom, from),
      dailySales(owner, from, to, daysInMonth),
    ]);

    return res.status(200).json({
      success: true,
      stats: {
        month,
        year,
        totalSales: current.sales,
        totalReceived: current.received,
        pendingAmount: current.pending,
        totalInvoices: current.invoices,
        change: {
          sales: change(current.sales, previous.sales),
          received: change(current.received, previous.received),
          pending: change(current.pending, previous.pending),
          invoices: change(current.invoices, previous.invoices),
        },
        daily,
      },
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ error: "Internal server error" });
  }
};