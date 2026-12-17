import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import {
  readSession,
  saveSession,
  clearSession,
  expire,
  signIn,
  register,
  fetchCurrentUser,
  errorMessage,
} from "../../api/client";

import { Auth } from "./useAuth";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setLoading] = useState(true);
  function logout() {
    clearSession();
    setUser(null);
  }

  useEffect(() => {
    let active = true;
    function expired() {
      setUser(null);
      toast.error("Your session has expired. Please log in again.");
    }
    window.addEventListener("sessionexpired", expired);
    async function restore() {
      if (!active) return;
      try {
        if (readSession()) {
          const profile = await fetchCurrentUser();
          if (active && readSession()) setUser(profile);
        }
      } catch (error) {
        if (active && readSession()) {
          logout();
          toast.error(errorMessage(error));
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    // Allow StrictMode's initial cleanup before starting the request.
    queueMicrotask(restore);
    return () => {
      active = false;
      window.removeEventListener("sessionexpired", expired);
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    const timer = setTimeout(
      expire,
      Math.max(0, readSession().expiresAt - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [user]);

  async function login(credentials) {
    saveSession(await signIn(credentials));
    try {
      const profile = await fetchCurrentUser();
      if (!readSession()) throw new Error("Expired");
      setUser(profile);
    } catch (error) {
      clearSession();
      throw error;
    }
  }
  // Use the profile returned by /users/me for navigation, even after a refresh.
  const hasRole = (role) => user?.roles.includes(role) ?? false;
  const isAdmin = hasRole("ADMIN");
  return (
    <Auth.Provider
      value={{
        user,
        hasRole,
        hasAnyRole: (roles) => roles.some(hasRole),
        isAdmin,
        home: isAdmin ? "/admin/dashboard" : "/dashboard",
        refreshProfile: async () => {
          const profile = await fetchCurrentUser();
          if (readSession()) setUser(profile);
        },
        isLoading,
        isAuthenticated: !!user,
        accessToken: readSession()?.accessToken,
        login,
        logout,
        register,
        fetchCurrentUser,
      }}
    >
      {children}
    </Auth.Provider>
  );
}
