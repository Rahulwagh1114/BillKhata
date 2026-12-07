import mongoose from "mongoose";
import Customer from "../models/customer.js";
import Invoice from "../models/invoiceModel.js";
import BusinessLogin from "../models/businessLogin.js";
import { buildInvoicePdf } from "../utils/invoicePdf.js";
import { sendInvoicePdf } from "../services/whatsapp.js";
 
// paise ke float error se bachne ke liye 2 decimal tak round
const round2 = (n) => Math.round(n * 100) / 100;
 
const badRequest = (res, message) =>
  res.status(400).json({ success: false, message });
 
// Create invoice: customer nahi hai to naya banega, hai to uske amounts badhenge
export const createInvoice = async (req, res) => {
  const session = await mongoose.startSession();

  try {
    const {
      name,
      mobile,
      address,
      items,
      discount = 0,
      paymentStatus,
      amountPaid = 0,
      dueDate,
      notes,
      sendWhatsApp = false,
    } = req.body;

    // ---- customer ----
    const cleanMobile = String(mobile || "").replace(/\D/g, "").slice(-10);

    if (!name || !String(name).trim()) {
      return badRequest(res, "Customer name is required");
    }
    if (!/^\d{10}$/.test(cleanMobile)) {
      return badRequest(res, "Please enter a valid 10 digit mobile number");
    }

    // ---- items ----
    const cleanItems = (Array.isArray(items) ? items : [])
      .map((item) => ({
        product: String(item.product || "").trim(),
        qty: Number(item.qty) || 0,
        rate: Number(item.rate) || 0,
        amount: round2(Number(item.amount) || 0),
      }))
      .filter((item) => item.product && item.amount > 0);

    if (cleanItems.length === 0) {
      return badRequest(res, "Please add at least one product with an amount");
    }

    // ---- totals ----
    const subtotal = round2(cleanItems.reduce((sum, item) => sum + item.amount, 0));
    const discountValue = round2(Number(discount) || 0);

    if (discountValue < 0 || discountValue > subtotal) {
      return badRequest(res, "Discount cannot be more than the subtotal");
    }

    const total = round2(subtotal - discountValue);
    if (total <= 0) {
      return badRequest(res, "Total amount must be greater than 0");
    }

    // ---- payment ----
    if (!["paid", "partial", "unpaid"].includes(paymentStatus)) {
      return badRequest(res, "Invalid payment status");
    }

    let paid = 0;
    if (paymentStatus === "paid") {
      paid = total;
    } else if (paymentStatus === "partial") {
      paid = round2(Number(amountPaid) || 0);
      if (paid <= 0 || paid >= total) {
        return badRequest(res, "For partial payment, paid amount must be more than 0 and less than the total");
      }
    }

    let due = null;
    if (paymentStatus !== "paid") {
      due = dueDate ? new Date(dueDate) : null;
      if (!due || Number.isNaN(due.getTime())) {
        return badRequest(res, "Please select a valid due date");
      }
    }

    let customer;
    let invoice;

    await session.withTransaction(async () => {
      customer = await Customer.findOneAndUpdate(
        { owner: req.businessLoginId, mobile: cleanMobile },
        {
          $setOnInsert: { name: String(name).trim(), address: address || "" },
          $set: { isActive: true },
          $inc: { totalAmount: total, paidAmount: paid },
        },
        {
          upsert: true,
         returnDocument: "after",
          runValidators: true,
          setDefaultsOnInsert: true,
          session,
        }
      );

      [invoice] = await Invoice.create(
        [
          {
            owner: req.businessLoginId,
            customer: customer._id,
            items: cleanItems,
            subtotal,
            discount: discountValue,
            totalAmount: total,
            paymentStatus,
            amountPaid: paid,
            dueDate: due,
            notes: notes || "",
          },
        ],
        { session }
      );
    });

    // ---- WhatsApp: only after the invoice is safely saved ----
    let whatsapp = { sent: false };

    if (sendWhatsApp) {
      try {
        const business = await BusinessLogin.findById(req.businessLoginId);
        const invoiceNo = `INV-${String(invoice._id).slice(-6).toUpperCase()}`;

        const pdfBuffer = await buildInvoicePdf({
          business,
          customer,
          invoice: {
            invoiceNo,
            date: invoice.createdAt,
            dueDate: invoice.dueDate,
            items: invoice.items,
            subtotal: invoice.subtotal,
            discount: invoice.discount,
            total: invoice.totalAmount,
            amountPaid: invoice.amountPaid,
            balance: round2(invoice.totalAmount - invoice.amountPaid),
            paymentStatus: invoice.paymentStatus,
            notes: invoice.notes,
          },
        });

        await sendInvoicePdf({
          business,
          mobile: customer.mobile,
          pdfBuffer,
          fileName: `${invoiceNo}.pdf`,
          customerName: customer.name,
          invoiceNo,
          totalText: `Rs. ${total.toLocaleString("en-IN")}`,
        });

        whatsapp = { sent: true };
      } catch (err) {
        console.log("WhatsApp send failed:", err.message);
        whatsapp = { sent: false, error: err.message };
      }
    }

    return res.status(201).json({
      success: true,
      message: "Invoice created successfully",
      invoice,
      customer,
      whatsapp,
    });
  } catch (error) {
    if (error.name === "ValidationError") {
      const message = Object.values(error.errors)
        .map((e) => e.message)
        .join(", ");
      return badRequest(res, message);
    }

    console.log(error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  } finally {
    session.endSession();
  }
};


export const getCustomerInvoices = async (req, res) => {
  try {
    const { id } = req.params;

    const invoices = await Invoice.find({
      owner: req.businessLoginId,
      customer: id,            // schema me jo naam ho wahi likho: customer / customerId
    })  .populate("customer", "name mobile address")
       .populate("owner", "businessName username mobile email")
  .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: invoices.length,
      invoices,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: error.message || "Could not fetch invoices",
    });
  }
};

// get All invoices
export const getInvoicesAll=async(req,res)=>{
  try{
    const invoicesAll=await Invoice.find({
       owner: req.businessLoginId,
    })  .populate("customer", "name mobile address")
      .populate("owner", "businessName username mobile email")
  .sort({ createdAt: -1 });

    return res.status(200).json({
      success:true,
      count:invoicesAll.length,
      invoicesAll
    })

  }catch(error){
    return res.status(500).json({error:"Internal server error"});
  }
}