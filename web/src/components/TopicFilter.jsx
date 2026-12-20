import * as React from "react";
import { useState } from "react";
import { Box, ButtonBase, Fade, Menu, MenuItem } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { ChevronDown, ListFilter } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import routes from "./routes";
import { topicDisplayName } from "../app/utils";
import { badgeColorSx, topicStyle } from "../app/topicStyle";
import TopicIcon from "./TopicIcon";
import UnreadCount from "./UnreadCount";

// Custom fork: the topic filter in the header (replaces the tab row). A white pill showing the
// current topic (or All) opens a drop-down with every topic, its icon and unread count.
export const TopicBadge = ({ subscription, size = 24 }) => {
  if (!subscription) {
    return (
      // All topics: a bare filter icon (no tile)
      <Box sx={{ ...badgeSx(size), color: "text.primary" }}>
        <ListFilter size={Math.round(size * 0.7)} />
      </Box>
    );
  }
  const { color, iconName } = topicStyle(subscription);
  return (
    <Box sx={{ ...badgeSx(size), ...badgeColorSx(color) }}>
      <TopicIcon name={iconName} size={Math.round(size * 0.6)} />
    </Box>
  );
};

const badgeSx = (size) => ({
  width: size,
  height: size,
  borderRadius: `${Math.round(size * 0.27)}px`,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  flexShrink: 0,
});

const TopicFilter = ({ subscriptions, selected }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [anchorEl, setAnchorEl] = useState(null);
  const totalNew = subscriptions.reduce((sum, s) => sum + s.new, 0);
  const totalAll = subscriptions.reduce((sum, s) => sum + (s.total ?? 0), 0);
  const go = (subscription) => {
    setAnchorEl(null);
    navigate(subscription ? routes.forSubscription(subscription) : routes.app);
  };
  return (
    <>
      <ButtonBase
        onClick={(ev) => setAnchorEl(ev.currentTarget)}
        aria-label={t("notifications_topic_tabs")}
        aria-haspopup="menu"
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 0.75,
          minWidth: 0,
          height: 36,
          pl: 0.75,
          pr: 1,
          borderRadius: "18px",
          backgroundColor: "background.paper",
          color: "text.primary",
          fontWeight: 700,
          fontSize: 15,
        }}
      >
        <TopicBadge subscription={selected} size={24} />
        <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 140 }}>
          {selected ? topicDisplayName(selected) : t("notifications_topic_tabs_all")}
        </Box>
        {/* A topic's own count is always 0 while it's open (opening marks it read), so only All shows one */}
        {!selected && <UnreadCount count={totalNew} total={totalAll} />}
        <ChevronDown size={16} style={{ flexShrink: 0, opacity: 0.6 }} />
      </ButtonBase>
      <Menu
        anchorEl={anchorEl}
        open={!!anchorEl}
        onClose={() => setAnchorEl(null)}
        slots={{ transition: Fade }}
        transformOrigin={{ horizontal: "left", vertical: "top" }}
        anchorOrigin={{ horizontal: "left", vertical: "bottom" }}
        slotProps={{
          paper: {
            sx: {
              mt: 1,
              minWidth: 250,
              maxHeight: "70dvh",
              borderRadius: "22px",
              border: 0,
              p: 0.5,
              backgroundColor: (theme) => alpha(theme.palette.background.paper, 0.9),
              backdropFilter: "blur(20px)",
              WebkitBackdropFilter: "blur(20px)",
              boxShadow: "0 10px 40px rgba(0,0,0,0.25)",
            },
          },
          list: { sx: { py: 0 } },
        }}
      >
        <FilterItem
          label={t("notifications_topic_tabs_all_topics")}
          count={totalNew}
          total={totalAll}
          selected={!selected}
          onClick={() => go(null)}
        />
        {subscriptions.map((s) => (
          <FilterItem
            key={s.id}
            subscription={s}
            label={topicDisplayName(s)}
            count={s.new}
            total={s.total}
            selected={selected?.id === s.id}
            onClick={() => go(s)}
          />
        ))}
      </Menu>
    </>
  );
};

const FilterItem = ({ subscription, label, count, total, selected, onClick }) => (
  <MenuItem
    selected={selected}
    onClick={onClick}
    sx={{
      gap: 1.5,
      minHeight: 48,
      px: 1.25,
      borderRadius: "14px",
      fontSize: 16,
      "&.Mui-selected, &.Mui-selected:hover": { backgroundColor: (theme) => alpha(theme.palette.primary.main, 0.12) },
    }}
  >
    <TopicBadge subscription={subscription} size={28} />
    <Box component="span" sx={{ flexGrow: 1, overflow: "hidden", textOverflow: "ellipsis" }}>
      {label}
    </Box>
    <UnreadCount count={count} total={total} />
  </MenuItem>
);

export default TopicFilter;
