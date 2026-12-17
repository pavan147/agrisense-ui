import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  Outlet,
  Link,
  useLocation,
} from "react-router-dom";
import { ThemeProvider, CssBaseline, CircularProgress } from "@mui/material";
import { ToastContainer } from "react-toastify";
import theme from "./theme";
import { AuthProvider } from "./features/auth/AuthContext";
import { useAuth } from "./features/auth/useAuth";
import AuthPage from "./features/auth/AuthPage";
import MainLayout from "./components/MainLayout";
import { Dashboard, Profile } from "./features/Overview";

function ProtectedRoute() {
  const { pathname } = useLocation();
  return useAuth().isAuthenticated ? (
    <MainLayout />
  ) : (
    <Navigate replace to="/login" state={{ from: pathname }} />
  );
}
function PublicRoute() {
  const { state } = useLocation();
  return useAuth().isAuthenticated ? (
    <Navigate
      replace
      to={state?.from === "/profile" ? "/profile" : "/dashboard"}
    />
  ) : (
    <Outlet />
  );
}
function Message({ title }) {
  return (
    <main className="center">
      <h1>{title}</h1>
      <Link to="/">Go home</Link>
    </main>
  );
}
function AppRoutes() {
  const { isLoading, isAuthenticated } = useAuth();
  if (isLoading)
    return (
      <div className="center">
        <CircularProgress aria-label="Loading account" />
      </div>
    );
  return (
    <Routes>
      <Route
        path="/"
        element={
          <Navigate replace to={isAuthenticated ? "/dashboard" : "/login"} />
        }
      />
      <Route element={<PublicRoute />}>
        <Route path="/login" element={<AuthPage key="login" />} />
        <Route path="/register" element={<AuthPage key="register" signup />} />
      </Route>
      <Route element={<ProtectedRoute />}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/profile" element={<Profile />} />
      </Route>
      <Route
        path="/unauthorized"
        element={<Message title="403 · Access denied" />}
      />
      <Route path="*" element={<Message title="404 · Page not found" />} />
    </Routes>
  );
}
export default function App() {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <BrowserRouter>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </BrowserRouter>
      <ToastContainer position="bottom-right" />
    </ThemeProvider>
  );
}
