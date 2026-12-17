import { useEffect, useState } from "react";
import "./Hero.css";
import SalesOverview from "./SalesOverview";
import api from "../../api";
import { useNavigate } from "react-router-dom";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const now = new Date();
const year = now.getFullYear();

const formatChange = (value) => {
  const n = Math.round(Math.abs(Number(value ?? 0)));
  return Math.min(n, 99);
};

// outside the component, so it is available everywhere
const formatRupees = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN")}`;

function Hero() {
  const [range, setRange] = useState(now.getMonth());
  const [loginDetails, setLoginDetails] = useState(null);
  const [stats, setStats] = useState(null);

  const navigate=useNavigate();

  useEffect(() => {
    const getLoginDetail = async () => {
      try {
        const response = await api.get("/loginDetail");
        setLoginDetails(response.data.loginData);
      } catch (err) {
        console.log(err);
      }
    };
    getLoginDetail();
  }, []);

  useEffect(() => {
    const getStatsData = async () => {
      try {
        const response = await api.get("/dashboard/stats", {
          params: { month: range, year },
        });
        setStats(response.data.stats);
      } catch (err) {
        console.log(err);
      }
    };
    getStatsData();
  }, [range]);

  const cards = [
    {
      label: "Total Sales",
      value: formatRupees(stats?.totalSales),
      change: stats?.change?.sales,
      icon: "fa-solid fa-bag-shopping",
      color: "blue",
    },
    {
      label: "Total Received",
      value: formatRupees(stats?.totalReceived),
      change: stats?.change?.received,
      icon: "fa-solid fa-bag-shopping",
      color: "green",
    },
    {
      label: "Outstanding",
      value: formatRupees(stats?.pendingAmount),
      change: stats?.change?.pending,
      icon: "fa-solid fa-hourglass-half",
      color: "orange",
      danger: true,
    },
    {
      label: "Total Invoices",
      value: stats?.totalInvoices ?? 0,
      change: stats?.change?.invoices,
      icon: "fa-solid fa-file-lines",
      color: "purple",
    },
  ];

  return (
    <main className="heroDiv">
      <header className="heroTopItem">
        <div className="heroWelcome">
          <h3>Welcome, {loginDetails?.username} 👋</h3>
          <p>Here's what's happening with your business today.</p>
        </div>

        <div className="btnInvoice">
          <button onClick={()=> navigate(`/dashboard/invoicesAll/invoice`)} >Create Invoice</button>
        </div>

        <div className="heroUser">
          <select
            className="salesSelect"
            value={range}
            onChange={(e) => setRange(Number(e.target.value))}
          >
            {MONTHS.map((name, index) => (
              <option key={name} value={index}>
                {name} {year}
              </option>
            ))}
          </select>

          <a href="/" className="heroHomeLink">
            {" "}
            <i className="fa-solid fa-house"></i> Home
          </a>
          <div className="loginShow">
            <span className="loginAvatar">
              {loginDetails?.businessName.charAt(0).toUpperCase()}
            </span>
            <span className="loginName">{loginDetails?.businessName}</span>
          </div>
        </div>
      </header>

      <section className="statCards">
        {cards.map((stat) => (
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

            <p className="statChange">
              <span
                className={`statArrow ${(stat.change ?? 0) < 0 ? "down" : ""}`}
              >
                <i
                  className={`fa-solid ${
                    (stat.change ?? 0) < 0 ? "fa-arrow-down" : "fa-arrow-up"
                  }`}
                ></i>{" "}
                {formatChange(stat.change)}%
              </span>
              from last month
            </p>
          </div>
        ))}
      </section>

      <SalesOverview
        data={stats?.daily || []}
        monthName={MONTHS[range]}
        year={year}
      />
    </main>
  );
}

export default Hero;
