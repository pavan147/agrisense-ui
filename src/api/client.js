import axios from "axios";

// 1. Session storage. This key identifies our saved login in the current browser tab.
const key = "agrisense.session";
// Read the saved JSON text as an object. Missing or unreadable data returns null.
export function readSession() {
  try {
    return JSON.parse(sessionStorage.getItem(key));
  } catch {
    return null;
  }
}
// The login response contains a token and its lifetime (expiresIn) in seconds.
export function saveSession({ accessToken, expiresIn }) {
  // Date.now() uses milliseconds, so multiply seconds by 1,000.
  let expiresAt = Date.now() + expiresIn * 1000;
  try {
    // A JWT has three parts separated by dots. Index 1 is the payload.
    const payload = accessToken
      .split(".")[1]
      .replace(/-/g, "+")
      .replace(/_/g, "/");
    // atob decodes the text prepared above. The backend verifies the JWT signature.
    const { exp } = JSON.parse(atob(payload));
    // exp is a timestamp in seconds. Use the earlier of the two expiry times.
    if (exp) expiresAt = Math.min(expiresAt, exp * 1000);
  } catch {
    throw new Error("Invalid session");
  }
  if (!Number.isFinite(expiresAt)) throw new Error("Invalid expiration");
  // Storage needs text, so convert the object to JSON. It survives a page refresh.
  sessionStorage.setItem(key, JSON.stringify({ accessToken, expiresAt }));
}
// Logout removes the local copy. The server token can still be valid.
export function clearSession() {
  sessionStorage.removeItem(key);
}
// The timer and an API request can both detect expiry. Notify React only once.
export function expire() {
  if (!readSession()) return;
  clearSession();
  // AuthContext listens for this event to clear the user and show a message.
  window.dispatchEvent(new Event("sessionexpired"));
}

// 2. Shared Axios settings. Axios adds the base URL to paths like /users/me.
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "http://localhost:8080/api/v1",
  // Stop waiting after 12 seconds.
  timeout: 12000,
  headers: { "Content-Type": "application/json" },
});
// This function runs before each request. config holds its settings.
api.interceptors.request.use((config) => {
  // Login and registration set public to true because they need no token.
  if (config.public) return config;
  const session = readSession();
  // The ?. operator safely handles a missing session. Stop if the token is missing or expired.
  if (!session?.accessToken || !(session.expiresAt > Date.now())) {
    expire();
    throw new Error("Session unavailable");
  }
  // Spring Security expects the token in this header with the Bearer prefix.
  config.headers.Authorization = "Bearer " + session.accessToken;
  return config;
});
// This function registers handlers for successful responses and failed requests.
api.interceptors.response.use(
  // Give the caller just the response body.
  (response) => response.data,
  // A 401 means authentication failed. Only expire the session if the request used the current token.
  (error) => {
    if (
      error.response?.status === 401 &&
      // This check also prevents a failed login from triggering a session expiry message.
      error.config?.headers?.Authorization ===
        "Bearer " + readSession()?.accessToken
    )
      expire();
    // Pass the error to the caller so its catch block can handle it.
    return Promise.reject(error);
  },
);

// 3. Backend calls. Send only the listed fields so confirmPassword stays in the form.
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
// POST sends the email and password. AuthContext saves the returned token.
export const signIn = (credentials) =>
  api.post("/auth/login", credentials, { public: true });
// GET reads the current profile. The request interceptor adds the token automatically.
export const fetchCurrentUser = () => api.get("/users/me");

// 4. Turn HTTP status codes into friendly messages. Network failures may have no response.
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
