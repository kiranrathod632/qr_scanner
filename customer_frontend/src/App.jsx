import React, { useState, useEffect } from "react";
import AppRoutes from "./routes/AppRoutes";
import { CustomerAuthProvider } from "./context/CustomerAuthContext";

export default function App() {
  // Theme state: 'light' | 'dark'
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem("rt_customer_theme") || localStorage.getItem("rt_admin_theme");
    if (saved) return saved;
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
      root.setAttribute("data-theme", "dark");
    } else {
      root.classList.remove("dark");
      root.setAttribute("data-theme", "light");
    }
    localStorage.setItem("rt_customer_theme", theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  };

  return (
    <CustomerAuthProvider>
      <AppRoutes theme={theme} onToggleTheme={toggleTheme} />
    </CustomerAuthProvider>
  );
}
