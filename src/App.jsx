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
import RoleProtectedRoute from "./routes/RoleProtectedRoute";
import AdminDashboard from "./features/admin/AdminDashboard";
import Users from "./features/admin/Users";
import UserDetails from "./features/admin/UserDetails";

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
  const { isAuthenticated, home } = useAuth();
  const from = state?.from;
  const knownPath =
    /^\/(profile|dashboard|admin\/(dashboard|users(\/\d+)?))$/.test(from);
  return isAuthenticated ? (
    <Navigate replace to={knownPath ? from : home} />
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
  const { isLoading, isAuthenticated, home } = useAuth();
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
        element={<Navigate replace to={isAuthenticated ? home : "/login"} />}
      />
      <Route element={<PublicRoute />}>
        <Route path="/login" element={<AuthPage key="login" />} />
        <Route path="/register" element={<AuthPage key="register" signup />} />
      </Route>
      <Route element={<ProtectedRoute />}>
        <Route path="/admin" element={<RoleProtectedRoute roles={["ADMIN"]} />}>
          <Route path="dashboard" element={<AdminDashboard />} />
          <Route path="users" element={<Users />} />
          <Route path="users/:userId" element={<UserDetails />} />
          <Route path="*" element={<Message title="404 · Page not found" />} />
        </Route>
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
