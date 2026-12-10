"use client";
import { createTheme } from "@mui/material/styles";

/** Colours carried over from the original site. */
export const tokens = {
  accent: "#ffba00",
  windowsBlue: "#0078d4",
  titleBar: "#232425",
  panel: "#333333",
  border: "#525252",
  taskbarHeight: 48,
} as const;

export const theme = createTheme({
  palette: {
    mode: "dark",
    primary: { main: tokens.windowsBlue },
    secondary: { main: tokens.accent },
    background: { default: "#1b1b1b", paper: tokens.panel },
  },
  typography: {
    fontFamily: '"Segoe UI", -apple-system, BlinkMacSystemFont, Roboto, "Helvetica Neue", Arial, sans-serif',
    button: { textTransform: "none" },
  },
  components: {
    MuiButtonBase: { defaultProps: { disableRipple: false } },
    MuiLink: { defaultProps: { underline: "hover" } },
  },
});
