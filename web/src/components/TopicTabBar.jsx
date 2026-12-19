import * as React from "react";
import { Box, Tab, Tabs } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import routes from "./routes";
import { topicDisplayName } from "../app/utils";
import { topicStyle } from "../app/topicStyle";
import { look } from "./theme";

const ALL_TAB = "all";

/**
 * Row of topic tabs under the header (custom fork; replaces the sidebar topic list). The first tab
 * is the combined "All" view. Shown on every page so Settings has a way back; no tab is selected
 * there. Tabs keep subscription order so they never move.
 */
const TopicTabBar = (props) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { subscriptions, selected, onAllView } = props;
  if (!subscriptions || subscriptions.length === 0) {
    return null;
  }

  const totalNew = subscriptions.reduce((sum, s) => sum + s.new, 0);
  let value = false;
  if (selected) {
    value = selected.id;
  } else if (onAllView) {
    value = ALL_TAB;
  }

  const handleChange = (ev, newValue) => {
    if (newValue === ALL_TAB) {
      navigate(routes.app);
    } else {
      navigate(routes.forSubscription(subscriptions.find((s) => s.id === newValue)));
    }
  };

  return (
    <Box sx={{ borderTop: (theme) => `1px solid ${theme.palette.divider}`, px: { xs: 1, sm: 2 } }}>
      <Tabs
        value={value}
        onChange={handleChange}
        variant="scrollable"
        scrollButtons={false}
        aria-label={t("notifications_topic_tabs")}
        sx={{
          minHeight: look.tabsHeight,
          "& .MuiTabs-indicator": { display: "none" },
          // Fade at the right edge hints that the row scrolls when there are many topics
          "& .MuiTabs-scroller": { maskImage: "linear-gradient(90deg, #000 calc(100% - 20px), transparent)" },
          "& .MuiTabs-flexContainer": { gap: 0.25, pr: 2, alignItems: "center", height: look.tabsHeight },
        }}
      >
        <TopicTab value={ALL_TAB} label={t("notifications_topic_tabs_all")} newCount={totalNew} />
        {subscriptions.map((subscription) => {
          const style = topicStyle(subscription);
          const name = topicDisplayName(subscription);
          const isSelected = value === subscription.id;
          return (
            <TopicTab
              key={subscription.id}
              value={subscription.id}
              label={isSelected ? name : null}
              aria-label={`${name}, ${subscription.new}`}
              title={name}
              newCount={subscription.new}
              Icon={style.Icon}
              iconColor={style.color}
            />
          );
        })}
      </Tabs>
    </Box>
  );
};

// Selected: light grey fill and primary text (Finance Tracker's active tab). Topic tabs show the
// topic's icon in its colour and always a count (grey at 0); only the selected tab shows its name,
// so ~7 topics fit on a phone (the row still scrolls if there are more).
const TopicTab = ({ label, newCount, Icon, iconColor, ...props }) => (
  <Tab
    {...props}
    disableRipple
    label={
      <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.75 }}>
        {Icon && <Icon size={17} color={iconColor} strokeWidth={2.25} style={{ flexShrink: 0 }} />}
        {label}
        <UnreadCount count={newCount} />
      </Box>
    }
    sx={{
      minHeight: 32,
      height: 32,
      minWidth: 0,
      px: 1,
      py: 0,
      borderRadius: `${look.radiusField}px`,
      textTransform: "none",
      fontSize: 14,
      fontWeight: 600,
      color: "text.secondary",
      "&:hover": { color: "text.primary" },
      "&.Mui-selected": {
        backgroundColor: (theme) => alpha(theme.palette.text.primary, 0.08), // base-content 8%, like the .tabbar active item
        color: "primary.main",
      },
    }}
  />
);

export const UnreadCount = ({ count }) => (
  <Box
    component="span"
    sx={{
      minWidth: 18,
      height: 18,
      px: 0.5,
      borderRadius: `${look.radiusSelector}px`,
      backgroundColor: count > 0 ? "primary.main" : (theme) => alpha(theme.palette.text.primary, 0.07),
      color: count > 0 ? "primary.contrastText" : "text.disabled",
      fontSize: 11,
      fontWeight: 700,
      lineHeight: "18px",
      textAlign: "center",
      fontVariantNumeric: "tabular-nums",
      flexShrink: 0,
    }}
  >
    {count > 99 ? "99+" : count}
  </Box>
);

export default TopicTabBar;
