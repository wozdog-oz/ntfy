import * as React from "react";
import { Box } from "@mui/material";
import { alpha } from "@mui/material/styles";

// Custom fork: unread count pill, shown for every topic (grey at 0)
const UnreadCount = ({ count, onHeader = false }) => (
  <Box
    component="span"
    sx={{
      minWidth: 18,
      height: 18,
      px: 0.6,
      borderRadius: "9px",
      backgroundColor: (theme) => {
        if (count > 0) return onHeader ? theme.palette.header.main : theme.palette.primary.main;
        return alpha(theme.palette.text.primary, 0.07);
      },
      color: (theme) => {
        if (count > 0) return onHeader ? "#fff" : theme.palette.primary.contrastText;
        return theme.palette.text.disabled;
      },
      fontSize: 11,
      fontWeight: 700,
      lineHeight: "18px",
      textAlign: "center",
      fontVariantNumeric: "tabular-nums",
      flexShrink: 0,
      boxSizing: "border-box",
    }}
  >
    {count > 99 ? "99+" : count}
  </Box>
);

export default UnreadCount;
