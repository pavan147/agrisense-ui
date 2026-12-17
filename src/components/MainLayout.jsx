import { useState } from "react";
import { Link, Outlet, useNavigate, useLocation } from "react-router-dom";
import {
  Avatar,
  Drawer,
  IconButton,
  ListItemButton,
  Menu,
  MenuItem,
  Tooltip,
  useMediaQuery,
} from "@mui/material";
import MenuIcon from "@mui/icons-material/Menu";
import Logout from "@mui/icons-material/Logout";
import Dashboard from "@mui/icons-material/DashboardOutlined";
import Farm from "@mui/icons-material/Agriculture";
import Crop from "@mui/icons-material/Grass";
import Tasks from "@mui/icons-material/Checklist";
import Water from "@mui/icons-material/WaterDropOutlined";
import Basket from "@mui/icons-material/ShoppingBasketOutlined";
import Sales from "@mui/icons-material/TrendingUp";
import Expenses from "@mui/icons-material/ReceiptLong";
import Reports from "@mui/icons-material/BarChart";
import Bell from "@mui/icons-material/NotificationsOutlined";
import Person from "@mui/icons-material/PersonOutlined";
import Brand from "./Brand";
import { useAuth } from "../features/auth/useAuth";

import People from "@mui/icons-material/PeopleOutlined";
const farmerItems = [
  ["Dashboard", Dashboard, "/dashboard"],
  ["My Farms", Farm],
  ["Crops", Crop],
  ["Farm Activities", Tasks],
  ["Irrigation", Water],
  ["Harvest", Basket],
  ["Sales", Sales],
  ["Expenses", Expenses],
  ["Reports", Reports],
  ["Notifications", Bell],
];
function Sidebar({ compact, close, logout }) {
  const { isAdmin, hasRole } = useAuth();
  const items = [];
  if (isAdmin)
    items.push(
      [
        hasRole("FARMER") ? "Admin Dashboard" : "Dashboard",
        Dashboard,
        "/admin/dashboard",
      ],
      ["User Management", People, "/admin/users"],
    );
  if (hasRole("FARMER")) items.push(...farmerItems);
  items.push(["Profile", Person, "/profile"]);
  const { pathname } = useLocation();
  return (
    <nav aria-label="Main" style={{ width: compact ? 80 : 242 }}>
      {items.map(([label, Icon, path]) => (
        <Tooltip
          key={label}
          title={path ? (compact ? label : "") : label + " · Coming soon"}
          placement="right"
        >
          <div>
            <ListItemButton
              aria-label={label}
              disabled={!path}
              selected={pathname === path || pathname.startsWith(path + "/")}
              {...(path ? { component: Link, to: path, onClick: close } : {})}
            >
              <Icon />
              {!compact && label}
            </ListItemButton>
          </div>
        </Tooltip>
      ))}
      <ListItemButton aria-label="Log out" onClick={logout}>
        <Logout />
        {!compact && "Log out"}
      </ListItemButton>
    </nav>
  );
}

export default function MainLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const mobile = useMediaQuery("(max-width: 800px)");
  const [open, setOpen] = useState(false);
  const [compact, setCompact] = useState(false);
  const [anchor, setAnchor] = useState(null);
  function leave() {
    logout();
    navigate("/login", { replace: true });
  }
  const sidebar = (
    <Sidebar
      compact={!mobile && compact}
      close={() => setOpen(false)}
      logout={leave}
    />
  );
  return (
    <>
      <header>
        <IconButton
          aria-label="Toggle navigation"
          onClick={() => (mobile ? setOpen(!open) : setCompact(!compact))}
        >
          <MenuIcon />
        </IconButton>
        <Brand />
        <span>
          {user.firstName} {user.lastName}
        </span>
        <IconButton
          aria-label="Account menu"
          onClick={(event) => setAnchor(event.currentTarget)}
        >
          <Avatar sx={{ bgcolor: "primary.main", fontSize: 16 }}>
            {user.firstName[0]}
            {user.lastName[0]}
          </Avatar>
        </IconButton>
        <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
          <MenuItem
            component={Link}
            to="/profile"
            onClick={() => setAnchor(null)}
          >
            Profile
          </MenuItem>
          <MenuItem onClick={leave}>Log out</MenuItem>
        </Menu>
      </header>
      <div className="shell">
        {mobile ? (
          <Drawer open={open} onClose={() => setOpen(false)}>
            {sidebar}
          </Drawer>
        ) : (
          sidebar
        )}
        <main>
          <Outlet />
        </main>
      </div>
    </>
  );
}
