import * as React from "react";
import { useRef, useState } from "react";
import { Box, Button, ButtonBase, Card, Drawer, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { ChevronRight, GripVertical } from "lucide-react";
import { useTranslation } from "react-i18next";
import { topicDisplayName } from "../app/utils";
import { TOPIC_COLORS, TOPIC_ICONS, topicStyle } from "../app/topicStyle";
import subscriptionManager from "../app/SubscriptionManager";
import { UnreadCount } from "./TopicTabBar";
import { look } from "./theme";

// Custom fork: Settings card listing every subscribed topic with its colour, icon and unread
// count. Drag a row by its grip to reorder the header tabs; tap a row to open a bottom sheet to
// pick the colour and icon shown in the tabs.
const TopicSettings = ({ subscriptions }) => {
  const { t } = useTranslation();
  const [editId, setEditId] = useState(null);
  const drag = useDragReorder(subscriptions ?? []);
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
      <Box ref={drag.listRef}>
        {drag.items.map((subscription, index) => {
          const dragging = drag.dragId === subscription.id;
          return (
            <Box
              key={subscription.id}
              sx={{
                display: "flex",
                alignItems: "center",
                position: "relative",
                zIndex: dragging ? 2 : 0,
                transform: dragging ? `translateY(${drag.offset}px)` : "none",
                backgroundColor: "background.paper",
                boxShadow: dragging ? "0 4px 16px rgba(0,0,0,0.18)" : "none",
                borderRadius: dragging ? `${look.radiusField}px` : 0,
                borderBottom: (theme) => (index < drag.items.length - 1 && !dragging ? `1px solid ${theme.palette.divider}` : "none"),
              }}
            >
              <Box
                component="span"
                role="button"
                aria-label={t("prefs_topics_reorder", { topic: topicDisplayName(subscription) })}
                onPointerDown={(ev) => drag.onPointerDown(ev, subscription.id)}
                sx={{
                  display: "flex",
                  alignItems: "center",
                  alignSelf: "stretch",
                  pr: 1,
                  pl: 0.25,
                  color: "text.disabled",
                  cursor: dragging ? "grabbing" : "grab",
                  touchAction: "none",
                }}
              >
                <GripVertical size={18} />
              </Box>
              <ButtonBase
                onClick={() => setEditId(subscription.id)}
                sx={{ display: "flex", flexGrow: 1, minWidth: 0, alignItems: "center", gap: 1.5, py: 1.25, textAlign: "left" }}
              >
                <TopicIconBox subscription={subscription} />
                <Typography sx={{ flexGrow: 1, fontWeight: 600, minWidth: 0 }} noWrap>
                  {topicDisplayName(subscription)}
                </Typography>
                <UnreadCount count={subscription.new} />
                <ChevronRight size={18} style={{ opacity: 0.4, flexShrink: 0 }} />
              </ButtonBase>
            </Box>
          );
        })}
      </Box>
      <TopicStyleSheet subscription={editing} onClose={() => setEditId(null)} />
    </Card>
  );
};

// Pointer-based drag to reorder (works with touch, no extra library). While dragging, the list is
// reordered live and the dragged row follows the finger; on release the order is saved.
const useDragReorder = (subscriptions) => {
  const listRef = useRef(null);
  const state = useRef(null);
  const [dragId, setDragId] = useState(null);
  const [offset, setOffset] = useState(0);
  const [order, setOrder] = useState(null);

  const items = order ? order.map((id) => subscriptions.find((s) => s.id === id)).filter(Boolean) : subscriptions;

  const onPointerDown = (ev, id) => {
    ev.preventDefault();
    const ids = subscriptions.map((s) => s.id);
    const startIndex = ids.indexOf(id);
    const rows = listRef.current?.children;
    const rowHeight = rows?.[startIndex]?.getBoundingClientRect().height || 52;
    state.current = { id, ids, startIndex, index: startIndex, startY: ev.clientY, rowHeight };
    ev.currentTarget.setPointerCapture(ev.pointerId);
    setDragId(id);
    setOrder(ids);
    setOffset(0);

    const onMove = (e) => {
      const s = state.current;
      const dy = e.clientY - s.startY;
      const index = Math.max(0, Math.min(s.ids.length - 1, s.startIndex + Math.round(dy / s.rowHeight)));
      if (index !== s.index) {
        const next = s.ids.filter((x) => x !== s.id);
        next.splice(index, 0, s.id);
        s.index = index;
        setOrder(next);
      }
      setOffset(dy - (index - s.startIndex) * s.rowHeight);
    };
    const onUp = async () => {
      const s = state.current;
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      const next = s.ids.filter((x) => x !== s.id);
      next.splice(s.index, 0, s.id);
      state.current = null;
      setDragId(null);
      setOffset(0);
      if (s.index !== s.startIndex) {
        await subscriptionManager.setTopicOrder(next);
      }
      setOrder(null);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  return { listRef, items, dragId, offset, onPointerDown };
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
