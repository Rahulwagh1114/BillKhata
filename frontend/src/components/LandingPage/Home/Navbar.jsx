import { useState, useContext } from "react";
import Logo from "./Logo";
import "./Navbar.css";
import { NavLink, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import Autho from "../../Dashboard/Autho";
import { MyContext } from "../../../MyContext";

function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const [showAutho, setShowAutho] = useState(false);
  const { isLogin, setIsLogin } = useContext(MyContext);

  const navigate = useNavigate();
  const API_URL = import.meta.env.VITE_API_URL;

  const toggleMenu = () => setIsOpen((prev) => !prev);
  const closeMenu = () => setIsOpen(false);

  // Dashboard click: login nahi hai to message dikhao aur login modal kholo
  const handleDashboardClick = (e) => {
    closeMenu();
    if (!isLogin) {
      e.preventDefault();
      toast.error("Please login first", { id: "login-required" });
      setShowAutho(true);
    }
  };

  const handleLogout = async (e) => {
    e.preventDefault();
    try {
      await fetch(`${API_URL}/logout`, {
        method: "GET",
        credentials: "include",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
        },
      });
    } catch (err) {
      console.error("Logout request failed:", err);
    } finally {
      localStorage.removeItem("accessToken");
      localStorage.removeItem("user");
      localStorage.removeItem("businessLogin");
      setIsLogin(false);
      closeMenu();
      toast.success("Logout successful");
      navigate("/");
    }
  };

  return (
    <>
      <header className="navbar">
        <div className="titleDiv">
          <Logo />
        </div>

        <div className={`navMenu ${isOpen ? "open" : ""}`}>
          <div className="optionsDiv">
            <ul>
              <li><NavLink to="/" end onClick={closeMenu}>Home</NavLink></li>
              <li><NavLink to="/features" onClick={closeMenu}>Features</NavLink></li>
              <li><NavLink to="/pricing" onClick={closeMenu}>Pricing</NavLink></li>
              <li><NavLink to="/dashboard" onClick={handleDashboardClick}>Dashboard</NavLink></li>
            </ul>
          </div>

          <div className="authDiv">
            {isLogin ? (
              <a href="#" className="loginBtn" onClick={handleLogout}>
                <i className="fa-solid fa-user"></i>
                Logout <i className="fa-solid fa-right-from-bracket"></i>
              </a>
            ) : (
              <a
                href="#"
                className="loginBtn"
                onClick={(e) => {
                  e.preventDefault();
                  setShowAutho(true);
                }}
              >
                <i className="fa-solid fa-user"></i>
                Login <i className="fa-solid fa-right-to-bracket"></i>
              </a>
            )}
          </div>
        </div>

        <button
          className="hamburgerBtn"
          onClick={toggleMenu}
          aria-label="Toggle menu"
          aria-expanded={isOpen}
        >
          <i className={isOpen ? "fa-solid fa-xmark" : "fa-solid fa-bars"}></i>
        </button>
      </header>

      {showAutho && <Autho onClose={() => setShowAutho(false)} />}
    </>
  );
}

export default Navbar;