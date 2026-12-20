import * as React from "react";
import { Box } from "@mui/material";
import { alpha } from "@mui/material/styles";

// Custom fork: message count pill, "unread / total" (e.g. **5** / 24). Unread is bold and in the
// accent colour when there is any; the total is muted. Without a total it shows unread only.
const UnreadCount = ({ count, total }) => (
  <Box
    component="span"
    aria-label={total === undefined ? `${count}` : `${count} unread of ${total}`}
    sx={{
      display: "inline-flex",
      alignItems: "center",
      gap: "3px",
      height: 18,
      px: 0.75,
      borderRadius: "9px",
      backgroundColor: (theme) => alpha(theme.palette.text.primary, 0.07),
      fontSize: 11,
      lineHeight: "18px",
      fontVariantNumeric: "tabular-nums",
      flexShrink: 0,
      whiteSpace: "nowrap",
    }}
  >
    <Box component="span" sx={{ fontWeight: 800, color: count > 0 ? "primary.main" : "text.disabled" }}>
      {count > 999 ? "999+" : count}
    </Box>
    {total !== undefined && (
      <Box component="span" sx={{ fontWeight: 600, color: "text.secondary" }}>
        / {total > 999 ? "999+" : total}
      </Box>
    )}
  </Box>
);

export default UnreadCount;
