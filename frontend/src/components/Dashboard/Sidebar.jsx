import { useState, useEffect } from "react";
import Logo from "../LandingPage/Home/Logo";
import "./Sidebar.css";
import {NavLink} from "react-router-dom";
import { useTranslation } from "react-i18next";
import LanguageSwitcher from "./LanguageSwitcher";



const menuItems = [
  { key: "dashboard", icon: "fa-solid fa-house", path: "/dashboard", end: true },
  { key: "invoices", icon: "fa-solid fa-file-lines", path: "/dashboard/invoicesAll" },
  { key: "customers", icon: "fa-solid fa-user-group", path: "/dashboard/customers" },
  { key: "products", icon: "fa-solid fa-bag-shopping", path: "/dashboard/products" },
  { key: "payments", icon: "fa-solid fa-wallet", path: "/dashboard/payments" },
  { key: "reports", icon: "fa-solid fa-chart-column", path: "/dashboard/reports" },
  { key: "settings", icon: "fa-solid fa-gear", path: "/dashboard/settings" },
    //   { name: "Inventory", icon: "fa-solid fa-boxes-stacked" },
     //   { name: "Expenses", icon: "fa-solid fa-receipt" },
      //   { name: "Staff", icon: "fa-solid fa-users" },
];


function Sidebar() {
  const [isOpen, setIsOpen] = useState(false);

  const { t } = useTranslation();

  const openSidebar = () => setIsOpen(true);
  const closeSidebar = () => setIsOpen(false);

  // Close on Escape key
  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, []);

  // Stop background scrolling while the mobile sidebar is open
  useEffect(() => {
    document.body.style.overflow = isOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  return (
    <>
      {/* Hamburger (visible only on mobile/tablet) */}
      <button
        className="sidebarToggle"
        onClick={openSidebar}
        aria-label="Open menu"
        aria-expanded={isOpen}
      >
        <i className="fa-solid fa-bars"></i>
      </button>

      {/* Dark overlay behind the sidebar */}
      <div
        className={`sidebarOverlay ${isOpen ? "show" : ""}`}
        onClick={closeSidebar}
      ></div>

      <aside className={`sidebar ${isOpen ? "open" : ""}`}>
        <div className="sidebarHeader">
          <Logo />
          <button
            className="sidebarClose"
            onClick={closeSidebar}
            // aria-label="Close menu"
          >
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>

        <nav className="sidebarOptions">
          <ul>
            {menuItems.map((item) => (
  <li key={item.key}>
    <NavLink to={item.path} end={item.end} onClick={closeSidebar}>
      <i className={item.icon}></i>
      <span>{t(`nav.${item.key}`)}</span>
    </NavLink>
  </li>
))}
          </ul>
        </nav>
        <LanguageSwitcher />
      </aside>
    </>
  );
}

export default Sidebar;