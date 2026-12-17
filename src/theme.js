import { createTheme } from "@mui/material/styles";
export default createTheme({
  palette: {
    primary: { main: "#166534" },
    secondary: { main: "#22C55E" },
    background: { default: "#f6f8f5" },
    text: { primary: "#142e21" },
  },
  typography: {
    fontFamily: '"Segoe UI", Arial, sans-serif',
    button: { textTransform: "none", fontWeight: 650, fontSize: 16 },
  },
  shape: { borderRadius: 10 },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: { root: { minHeight: 50 } },
    },
    MuiOutlinedInput: { styleOverrides: { input: { padding: "14px" } } },
  },
});
