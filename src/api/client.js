import axios from "axios";

const key = "agrisense.session";
export function readSession() {
  try {
    return JSON.parse(sessionStorage.getItem(key));
  } catch {
    return null;
  }
}
export function saveSession({ accessToken, expiresIn }) {
  let expiresAt = Date.now() + expiresIn * 1000;
  try {
    const payload = accessToken
      .split(".")[1]
      .replace(/-/g, "+")
      .replace(/_/g, "/");
    const { exp } = JSON.parse(atob(payload));
    if (exp) expiresAt = Math.min(expiresAt, exp * 1000);
  } catch {
    throw new Error("Invalid session");
  }
  if (!Number.isFinite(expiresAt)) throw new Error("Invalid expiration");
  sessionStorage.setItem(key, JSON.stringify({ accessToken, expiresAt }));
}
export function clearSession() {
  sessionStorage.removeItem(key);
}
export function expire() {
  if (!readSession()) return;
  clearSession();
  window.dispatchEvent(new Event("sessionexpired"));
}

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "http://localhost:8080/api/v1",
  timeout: 12000,
  headers: { "Content-Type": "application/json" },
});
api.interceptors.request.use((config) => {
  if (config.public) return config;
  const session = readSession();
  if (!session?.accessToken || !(session.expiresAt > Date.now())) {
    expire();
    throw new Error("Session unavailable");
  }
  config.headers.Authorization = "Bearer " + session.accessToken;
  return config;
});
api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    if (
      error.response?.status === 401 &&
      error.config?.headers?.Authorization ===
        "Bearer " + readSession()?.accessToken
    )
      expire();
    return Promise.reject(error);
  },
);

export const register = ({
  firstName,
  lastName,
  email,
  mobileNumber,
  password,
}) =>
  api.post(
    "/auth/register",
    { firstName, lastName, email, mobileNumber, password },
    { public: true },
  );
export const signIn = (credentials) =>
  api.post("/auth/login", credentials, { public: true });
export const fetchCurrentUser = () => api.get("/users/me");

export function errorMessage(error) {
  const status = error.response?.status;
  if (!status && axios.isAxiosError(error))
    return "Cannot reach AgriSense. Check your connection and try again.";
  return (
    {
      400: "Check your details and try again.",
      401: "Invalid email or password",
      403: "Access denied.",
      404: "Resource not found.",
      409: "This email is already registered.",
    }[status] || "Something went wrong. Please try again later."
  );
}
