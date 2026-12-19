import * as React from "react";
import { useState } from "react";
import { Box, Button, ButtonBase, Card, Drawer, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { topicDisplayName } from "../app/utils";
import { TOPIC_COLORS, TOPIC_ICONS, topicStyle } from "../app/topicStyle";
import subscriptionManager from "../app/SubscriptionManager";
import { UnreadCount } from "./TopicTabBar";
import { look } from "./theme";

// Custom fork: Settings card listing every subscribed topic with its colour, icon and unread
// count. Tapping a row opens a bottom sheet to pick the colour and icon shown in the header tabs.
const TopicSettings = ({ subscriptions }) => {
  const { t } = useTranslation();
  const [editId, setEditId] = useState(null);
  if (!subscriptions || subscriptions.length === 0) {
    return null;
  }
  const editing = subscriptions.find((s) => s.id === editId);
  return (
    <Card sx={{ p: 3 }} aria-label={t("prefs_topics_title")}>
      <Typography variant="h5">{t("prefs_topics_title")}</Typography>
      <Typography variant="body2" sx={{ color: "text.secondary", mb: 1 }}>
        {t("prefs_topics_description")}
      </Typography>
      {subscriptions.map((subscription) => (
        <ButtonBase
          key={subscription.id}
          onClick={() => setEditId(subscription.id)}
          sx={{
            display: "flex",
            width: "100%",
            alignItems: "center",
            gap: 1.5,
            py: 1.25,
            textAlign: "left",
            borderBottom: (theme) => `1px solid ${theme.palette.divider}`,
            "&:last-of-type": { borderBottom: 0 },
          }}
        >
          <TopicIconBox subscription={subscription} />
          <Typography sx={{ flexGrow: 1, fontWeight: 600, minWidth: 0 }} noWrap>
            {topicDisplayName(subscription)}
          </Typography>
          <UnreadCount count={subscription.new} />
          <ChevronRight size={18} style={{ opacity: 0.4, flexShrink: 0 }} />
        </ButtonBase>
      ))}
      <TopicStyleSheet subscription={editing} onClose={() => setEditId(null)} />
    </Card>
  );
};

const TopicIconBox = ({ subscription, size = 28 }) => {
  const { color, Icon } = topicStyle(subscription);
  return (
    <Box
      sx={{
        width: size,
        height: size,
        borderRadius: `${look.radiusBox - 2}px`,
        backgroundColor: color,
        color: "#fff",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
      }}
    >
      <Icon size={Math.round(size * 0.6)} />
    </Box>
  );
};

const SectionLabel = ({ children }) => (
  <Typography sx={{ fontSize: 11, fontWeight: 700, color: "text.secondary", textTransform: "uppercase", letterSpacing: 0.4, mb: 1 }}>
    {children}
  </Typography>
);

const TopicStyleSheet = ({ subscription, onClose }) => {
  const { t } = useTranslation();
  // Keep the last subscription while the sheet animates closed
  const [last, setLast] = useState(subscription);
  if (subscription && subscription !== last) {
    setLast(subscription);
  }
  const sub = subscription ?? last;
  const style = sub ? topicStyle(sub) : null;
  const save = (change) => subscriptionManager.setTopicStyle(sub.id, { color: sub.color, icon: sub.icon, ...change });
  return (
    <Drawer
      anchor="bottom"
      open={!!subscription}
      onClose={onClose}
      slotProps={{
        paper: {
          sx: {
            maxWidth: 520,
            mx: "auto",
            borderTopLeftRadius: 16,
            borderTopRightRadius: 16,
            p: 2,
            pb: "calc(16px + env(safe-area-inset-bottom))",
          },
        },
      }}
    >
      {sub && (
        <>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, mb: 2 }}>
            <TopicIconBox subscription={sub} size={34} />
            <Typography variant="h6" sx={{ flexGrow: 1, fontWeight: 600 }} noWrap>
              {topicDisplayName(sub)}
            </Typography>
            <UnreadCount count={sub.new} />
          </Box>
          <SectionLabel>{t("prefs_topics_colour")}</SectionLabel>
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1.25, mb: 2.5 }}>
            {TOPIC_COLORS.map((color) => (
              <ButtonBase
                key={color}
                aria-label={color}
                aria-pressed={style.color === color}
                onClick={() => save({ color })}
                sx={{
                  width: 32,
                  height: 32,
                  borderRadius: "50%",
                  backgroundColor: color,
                  outline: style.color === color ? "3px solid" : "none",
                  outlineColor: "primary.main",
                  outlineOffset: 2,
                }}
              />
            ))}
          </Box>
          <SectionLabel>{t("prefs_topics_icon")}</SectionLabel>
          <Box sx={{ display: "grid", gridTemplateColumns: "repeat(8, 1fr)", gap: 0.75 }}>
            {Object.entries(TOPIC_ICONS).map(([name, Icon]) => {
              const selected = style.iconName === name;
              return (
                <ButtonBase
                  key={name}
                  aria-label={name}
                  aria-pressed={selected}
                  onClick={() => save({ icon: name })}
                  sx={{
                    height: 40,
                    borderRadius: `${look.radiusField + 2}px`,
                    backgroundColor: (theme) => (selected ? style.color : alpha(theme.palette.text.primary, 0.06)),
                    color: selected ? "#fff" : "text.secondary",
                  }}
                >
                  <Icon size={19} />
                </ButtonBase>
              );
            })}
          </Box>
          <Box sx={{ display: "flex", justifyContent: "space-between", mt: 2 }}>
            <Button
              color="inherit"
              disabled={!style.custom}
              onClick={() => subscriptionManager.setTopicStyle(sub.id, {})}
              sx={{ color: "text.secondary" }}
            >
              {t("prefs_topics_reset")}
            </Button>
            <Button onClick={onClose}>{t("common_close")}</Button>
          </Box>
        </>
      )}
    </Drawer>
  );
};

export default TopicSettings;
