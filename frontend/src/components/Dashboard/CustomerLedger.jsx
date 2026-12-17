import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import "./CustomerLedger.css";
import api from "../../api";

function CustomerLedger() {
  const { id } = useParams();

  const [customer, setCustomer] = useState(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [invoices, setInvoices] = useState([]);
  const [selected, setSelected] = useState(null);

  const [payInvoice, setPayInvoice] = useState(null);
  const [payAmount, setPayAmount] = useState("");
  const [payError, setPayError] = useState("");
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    const loadData = async () => {
      try {
        const [customerRes, invoiceRes] = await Promise.all([
          api.get(`/customer/${id}`),
          api.get(`/customer/${id}/invoices`),
        ]);
        setCustomer(customerRes.data.customer);
        setInvoices(invoiceRes.data.invoices);
      } catch (err) {
        setError(err.response?.data?.message || "Could not load customer");
      }
    };
    loadData();
  }, [id]);

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === "Escape") {
        setSelected(null);
        setPayInvoice(null);
      }
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, []);

  // saare hooks ke baad hi early return
  if (error) return <p>{error}</p>;
  if (!customer) return <p>Loading...</p>;

  const formatAmount = (value) => `₹${Number(value).toLocaleString("en-IN")}`;

  const stats = [
    {
      label: "Total Purchased",
      value: formatAmount(customer.totalAmount),
      icon: "fa-solid fa-bag-shopping",
      color: "green",
    },
    {
      label: "Paid Amount",
      value: formatAmount(customer.paidAmount),
      icon: "fa-solid fa-bag-shopping",
      color: "blue",
    },
    {
      label: "Pending Amount",
      value: formatAmount(customer.pendingAmount),
      icon: "fa-solid fa-bag-shopping",
      color: "orange",
      danger: customer.pendingAmount > 0,
    },
  ];

  const formatDate = (value) =>
    new Date(value).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

  const filterdInvoices = invoices.filter((inv) => {
    const matchStatus = status === "all" || inv.paymentStatus === status;
    const q = search.toLowerCase().trim();
    const matchSearch = formatDate(inv.createdAt).toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  //edit payment status
  const openPay = (inv) => {
    setPayInvoice(inv);
    setPayAmount("");
    setPayError("");
  };

  const due = payInvoice ? payInvoice.totalAmount - payInvoice.amountPaid : 0;
  const entered = Number(payAmount) || 0;
  const remaining = Math.max(due - entered, 0);
  const nextStatus =
    entered <= 0
      ? payInvoice?.paymentStatus
      : entered >= due
        ? "paid"
        : "partial";

  const handlePay = async (sendWhatsApp) => {
    if (!(entered > 0)) return setPayError("Please enter a valid amount.");
    if (entered > due)
      return setPayError(`Amount cannot be more than the due ₹${due}.`);

    setPaying(true);
    setPayError("");

    try {
      const res = await api.patch(`/invoice/${payInvoice._id}/payment`, {
        amount: entered,
        sendWhatsApp,
      });

      const updated = res.data.invoice;

      // update only these fields, so the populated customer stays intact
      setInvoices((prev) =>
        prev.map((inv) =>
          inv._id === payInvoice._id
            ? {
                ...inv,
                amountPaid: updated.amountPaid,
                paymentStatus: updated.paymentStatus,
              }
            : inv,
        ),
      );

      if (sendWhatsApp) {
        alert(
          res.data.whatsapp?.sent
            ? "Payment saved and invoice sent on WhatsApp."
            : `Payment saved, but WhatsApp failed: ${res.data.whatsapp?.error || "unknown error"}`,
        );
      }

      setPayInvoice(null);
    } catch (err) {
      setPayError(
        err.response?.data?.message || "Could not update the payment.",
      );
    } finally {
      setPaying(false);
    }
  };

  return (
    <div className="customerLedgerDiv">
      <h1>Customer Ledger</h1>

      <div className="customerLedgerIcon">
        <div className="ledgerIcon">
          <span className="userAvatar1">
            {customer.name?.charAt(0).toUpperCase()}
          </span>
          <div>
            <h2>{customer.name}</h2>
            <p className="ledgerIconData">+91 {customer.mobile}</p>
          </div>
        </div>

        <section className="statCards">
          {stats.map((stat) => (
            <div className="statCard" key={stat.label}>
              <div className="statTop">
                <span className={`statIcon ${stat.color}`}>
                  <i className={stat.icon}></i>
                </span>
                <p className="statLabel">{stat.label}</p>
              </div>

              <h3 className={`statValue ${stat.danger ? "danger" : ""}`}>
                {stat.value}
              </h3>
            </div>
          ))}
        </section>
      </div>

      <div className="forAdjustFilters">
        <div className="searchBox1">
          <i className="fa-solid fa-magnifying-glass searchIcon"></i>
          <input
            type="text"
            className="searchInput"
            placeholder="Search by date (e.g. 03 Dec 2026)"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="statusFilter">
          {["all", "paid", "partial", "unpaid"].map((s) => (
            <button
              key={s}
              type="button"
              className={`${s} ${status === s ? "active" : ""}`}
              onClick={() => setStatus(s)}
            >
              {s.charAt(0).toUpperCase() + s.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <div className="ledgerTableDiv">
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Invoice-Ref</th>
              <th>Amount</th>
              <th>Due Amount</th>
              <th>Status</th>
              <th>Pay</th>
            </tr>
          </thead>
          <tbody>
            {filterdInvoices.length === 0 ? (
              <tr>
                <td colSpan="5">No transactions yet</td>
              </tr>
            ) : (
              filterdInvoices.map((inv) => (
                <tr
                  key={inv._id}
                  className="clickRow"
                  onClick={() => setSelected(inv)}
                >
                  <td>{formatDate(inv.createdAt)}</td>
                  <td>INV-{inv._id.slice(-6).toUpperCase()}</td>
                  <td>₹{inv.totalAmount.toLocaleString("en-IN")}</td>
                  <td>₹{inv.dueAmount.toLocaleString("en-IN")}</td>
                  <td>
                    <span className={`badge ${inv.paymentStatus}`}>
                      {inv.paymentStatus.charAt(0).toUpperCase() +
                        inv.paymentStatus.slice(1)}
                    </span>
                  </td>
                  <td>
                    {inv.paymentStatus !== "paid" && (
                      <button
                        type="button"
                        className="editPayBtn"
                        title="Record payment"
                        onClick={(e) => {
                          e.stopPropagation(); // do not open the details popup
                          openPay(inv);
                        }}
                      >
                        <i className="fa-solid fa-pen-to-square"></i>
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Showing invoices details */}

      {selected && (
        <div className="invOverlay" onClick={() => setSelected(null)}>
          <div className="invModal" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="invClose"
              onClick={() => setSelected(null)}
              aria-label="Close"
            >
              <i className="fa-solid fa-xmark"></i>
            </button>

            <div className="invBusiness">
              <strong>{selected.owner?.businessName}</strong>
              <span>
                {selected.owner?.mobile}
                {selected.owner?.email ? ` | ${selected.owner.email}` : ""}
              </span>
            </div>

            <div className="invHead">
              <h3>INV-{selected._id.slice(-6).toUpperCase()}</h3>
              <span className={`badge ${selected.paymentStatus}`}>
                {selected.paymentStatus.charAt(0).toUpperCase() +
                  selected.paymentStatus.slice(1)}
              </span>
            </div>

            <div className="invMeta">
              <div>
                <small>Customer</small>
                <strong>{selected.customer?.name || "-"}</strong>
                <span>{selected.customer?.mobile}</span>
              </div>
              <div>
                <small>Date</small>
                <strong>{formatDate(selected.createdAt)}</strong>
                {selected.dueDate && (
                  <span>Due: {formatDate(selected.dueDate)}</span>
                )}
              </div>
            </div>

            <table className="invItems">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Qty</th>
                  <th>Rate</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>
                {selected.items.map((item, i) => (
                  <tr key={i}>
                    <td>{item.product}</td>
                    <td>{item.qty}</td>
                    <td>₹{Number(item.rate).toLocaleString("en-IN")}</td>
                    <td>₹{Number(item.amount).toLocaleString("en-IN")}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="invTotals">
              <p>
                <span>Subtotal</span>
                <span>
                  ₹{Number(selected.subtotal).toLocaleString("en-IN")}
                </span>
              </p>
              <p>
                <span>Discount</span>
                <span>
                  - ₹{Number(selected.discount).toLocaleString("en-IN")}
                </span>
              </p>
              <p className="grand">
                <span>Total</span>
                <span>
                  ₹{Number(selected.totalAmount).toLocaleString("en-IN")}
                </span>
              </p>
              <p>
                <span>Paid</span>
                <span>
                  ₹{Number(selected.amountPaid).toLocaleString("en-IN")}
                </span>
              </p>
              <p
                className={`due ${selected.totalAmount - selected.amountPaid <= 0 ? "clear" : ""}`}
              >
                <span>Due</span>
                <span>
                  ₹
                  {Number(
                    selected.totalAmount - selected.amountPaid,
                  ).toLocaleString("en-IN")}
                </span>
              </p>
            </div>

            {selected.notes && (
              <p className="invNotes">Notes: {selected.notes}</p>
            )}
          </div>
        </div>
      )}

      {/* Edit payment satatus */}
      {payInvoice && (
        <div className="invOverlay" onClick={() => setPayInvoice(null)}>
          <div
            className="invModal payModal"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="invClose"
              onClick={() => setPayInvoice(null)}
              aria-label="Close"
            >
              <i className="fa-solid fa-xmark"></i>
            </button>

            <h3 className="payTitle">Record Payment</h3>
            <p className="paySub">
              INV-{payInvoice._id.slice(-6).toUpperCase()} ·{" "}
              {payInvoice.customer?.name}
            </p>

            <div className="payFigures">
              <div>
                <small>Total</small>
                <strong>
                  ₹{Number(payInvoice.totalAmount).toLocaleString("en-IN")}
                </strong>
              </div>
              <div>
                <small>Paid</small>
                <strong className="green">
                  ₹{Number(payInvoice.amountPaid).toLocaleString("en-IN")}
                </strong>
              </div>
              <div>
                <small>Due</small>
                <strong className="red">
                  ₹{Number(due).toLocaleString("en-IN")}
                </strong>
              </div>
            </div>

            <label htmlFor="payAmount">Amount received now (₹)</label>
            <div className="payInputRow">
              <input
                type="number"
                id="payAmount"
                min="1"
                max={due}
                placeholder="Enter amount"
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                autoFocus
              />
              <button
                type="button"
                className="payFull"
                onClick={() => setPayAmount(String(due))}
              >
                Full amount
              </button>
            </div>

            {entered > 0 && (
              <p className="payPreview">
                After this:{" "}
                <span className={`badge ${nextStatus}`}>{nextStatus}</span>
                {nextStatus === "partial" && (
                  <>
                    {" "}
                    · remaining{" "}
                    <strong>₹{remaining.toLocaleString("en-IN")}</strong>
                  </>
                )}
              </p>
            )}

            {payError && <p className="payError">{payError}</p>}

            <div className="payActions">
              <button
                type="button"
                className="paySave"
                disabled={paying}
                onClick={() => handlePay(false)}
              >
                {paying ? "Saving..." : "Save"}
              </button>
              <button
                type="button"
                className="payWhatsapp"
                disabled={paying}
                onClick={() => handlePay(true)}
              >
                <i className="fa-brands fa-whatsapp"></i> Save & Send WhatsApp
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default CustomerLedger;
