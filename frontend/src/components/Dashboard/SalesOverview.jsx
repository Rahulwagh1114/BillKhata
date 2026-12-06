import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import "./SalesOverview.css";

const formatRupees = (value) => `₹${Number(value).toLocaleString("en-IN")}`;

const formatAxis = (value) =>
  value >= 1000 ? `₹${value / 1000}k` : `₹${value}`;

function SalesOverview({ data = [], monthName, year }) {
  const hasSales = data.some((d) => d.sales > 0);

  return (
    <section className="salesOverview">
      <div className="salesHeader">
        <h3>Sales Overview{monthName ? ` - ${monthName} ${year}` : ""}</h3>
      </div>

      <div className="salesChart">
        {!hasSales ? (
          <p className="salesEmpty">No sales in this month.</p>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={data}
              margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
            >
              <defs>
                <linearGradient id="salesGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#4f46e5" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#4f46e5" stopOpacity={0} />
                </linearGradient>
              </defs>

              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#e8ebf7"
                vertical={false}
              />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 12, fill: "#64748b" }}
                axisLine={false}
                tickLine={false}
                interval="preserveStartEnd"
                minTickGap={12}
              />
              <YAxis
                tickFormatter={formatAxis}
                tick={{ fontSize: 12, fill: "#64748b" }}
                axisLine={false}
                tickLine={false}
                width={50}
              />
              <Tooltip
                labelFormatter={(label) => `${label} ${monthName}`}
                formatter={(value) => [formatRupees(value), "Sales"]}
                contentStyle={{
                  borderRadius: 10,
                  border: "1px solid #eef0fa",
                  boxShadow: "0 8px 20px rgba(79,70,229,0.12)",
                }}
              />
              <Area
                type="monotone"
                dataKey="sales"
                stroke="#4f46e5"
                strokeWidth={3}
                fill="url(#salesGradient)"
                dot={{ r: 3, fill: "#4f46e5" }}
                activeDot={{ r: 6 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
}

export default SalesOverview;
