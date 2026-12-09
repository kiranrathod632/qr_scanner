import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import {
  customerApi,
  getCustomerToken,
  setCustomerToken,
} from "../services/customerApi";

const CustomerAuthContext = createContext(null);

export function CustomerAuthProvider({ children }) {
  const [customer, setCustomer] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadCustomerProfile = useCallback(async () => {
    const token = getCustomerToken();
    if (!token) {
      setCustomer(null);
      setLoading(false);
      return;
    }

    try {
      const res = await customerApi.auth.me();
      setCustomer(res.data);
    } catch {
      setCustomerToken("");
      setCustomer(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCustomerProfile();

    const handleUnauthorized = () => {
      setCustomerToken("");
      setCustomer(null);
    };
    window.addEventListener("rt-customer-unauthorized", handleUnauthorized);
    return () =>
      window.removeEventListener("rt-customer-unauthorized", handleUnauthorized);
  }, [loadCustomerProfile]);

  const loginCustomer = async (identifier, password) => {
    const res = await customerApi.auth.login({
      identifier: identifier.trim(),
      password,
    });
    const { token, ...profile } = res.data;
    setCustomerToken(token);
    setCustomer(profile);
    return profile;
  };

  const registerCustomer = async (payload) => {
    const res = await customerApi.auth.register(payload);
    const { token, ...profile } = res.data;
    setCustomerToken(token);
    setCustomer(profile);
    return profile;
  };

  const activateExistingCustomer = async (payload) => {
    const res = await customerApi.auth.activateAccount(payload);
    const { token, ...profile } = res.data;
    setCustomerToken(token);
    setCustomer(profile);
    return profile;
  };

  const logoutCustomer = () => {
    setCustomerToken("");
    setCustomer(null);
  };

  return (
    <CustomerAuthContext.Provider
      value={{
        customer,
        loading,
        setCustomer,
        loginCustomer,
        registerCustomer,
        activateExistingCustomer,
        logoutCustomer,
        refreshCustomer: loadCustomerProfile,
      }}
    >
      {children}
    </CustomerAuthContext.Provider>
  );
}

export function useCustomerAuth() {
  const ctx = useContext(CustomerAuthContext);
  if (!ctx) {
    throw new Error("useCustomerAuth must be used within CustomerAuthProvider");
  }
  return ctx;
}
