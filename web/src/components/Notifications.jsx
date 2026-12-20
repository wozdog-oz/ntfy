import {
  Container,
  ButtonBase,
  CardActions,
  CardContent,
  CircularProgress,
  Fade,
  Link,
  Modal,
  Snackbar,
  Stack,
  Tooltip,
  Card,
  Typography,
  IconButton,
  Box,
  Button,
  ListItemIcon,
  Menu,
  MenuItem,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
} from "@mui/material";
import * as React from "react";
import { Suspense, lazy, useEffect, useMemo, useState } from "react";
import {
  Check as CheckIcon,
  Copy as CopyIcon,
  EllipsisVertical as MoreVertIcon,
  Trash2 as DeleteIcon,
  ListX as DeleteDayIcon,
  Copy as CopyLinkIcon,
  ExternalLink as OpenLinkIcon,
  Paperclip as AttachmentOpenIcon,
  X as CloseLightboxIcon,
} from "lucide-react";
import InfiniteScroll from "react-infinite-scroll-component";
import { useTranslation } from "react-i18next";
import { alpha } from "@mui/material/styles";
import { useOutletContext } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import {
  copyToClipboard,
  formatBytes,
  formatDateTime,
  maybeActionErrors,
  openUrl,
  shortUrl,
  topicDisplayName,
  unmatchedTags,
} from "../app/utils";
import { ACTION_BROADCAST, ACTION_COPY, ACTION_HTTP, ACTION_VIEW } from "../app/actions";
import { formatMessage, formatTitle, isImage } from "../app/notificationUtils";
import { inlineIconColor, topicStyle } from "../app/topicStyle";
import TopicIcon from "./TopicIcon";
import { TopicBadge } from "./TopicFilter";
import prefs from "../app/Prefs";
import { appFromTags, isAppTag, senderFromTags } from "../app/appIcons";
import { LightboxBackdrop, VerticallyCenteredContainer } from "./styles";
import subscriptionManager from "../app/SubscriptionManager";
import notifier from "../app/Notifier";
import priority1 from "../img/priority-1.svg";
import priority2 from "../img/priority-2.svg";
import priority4 from "../img/priority-4.svg";
import priority5 from "../img/priority-5.svg";
import AttachmentIcon from "./AttachmentIcon";
import SwipeToDelete from "./SwipeToDelete";
import { useAutoSubscribe } from "./hooks";
import { usePrefCache } from "./PrefCache";

const topicsById = (subscriptions) =>
  Object.fromEntries(subscriptions.map((s) => [s.id, { subscription: s, name: topicDisplayName(s), style: topicStyle(s) }]));

const priorityFiles = {
  1: priority1,
  2: priority2,
  4: priority4,
  5: priority5,
};

export const AllSubscriptions = () => {
  // allNotifications is preloaded in Layout, so this view has its data on mount (no empty frame on switch).
  const { subscriptions, allNotifications } = useOutletContext();
  if (!subscriptions || allNotifications === null || allNotifications === undefined) {
    return <DeferredLoading />;
  }
  return <AllSubscriptionsList subscriptions={subscriptions} notifications={allNotifications} />;
};

export const SingleSubscription = () => {
  const { subscriptions, selected, allNotifications } = useOutletContext();
  useAutoSubscribe(subscriptions, selected);
  if (!selected || allNotifications === null || allNotifications === undefined) {
    return <DeferredLoading />;
  }
  return <SingleSubscriptionList subscription={selected} allNotifications={allNotifications} />;
};

const AllSubscriptionsList = (props) => {
  const { subscriptions, notifications } = props;
  // Looking at All means everything has been seen: clear every topic's unread count (and the app badge)
  const hasNew = subscriptions.some((s) => s.new > 0);
  useEffect(() => {
    if (hasNew) {
      subscriptions.filter((s) => s.new > 0).forEach((s) => subscriptionManager.markNotificationsRead(s.id));
    }
  }, [hasNew, subscriptions]);
  // Custom fork: empty states are blank (no curl hints)
  if (subscriptions.length === 0 || notifications.length === 0) {
    return null;
  }
  return <NotificationList key="all" notifications={notifications} topics={topicsById(subscriptions)} />;
};

const SingleSubscriptionList = (props) => {
  const { subscription, allNotifications } = props;
  // Filter the preloaded allNotifications instead of a per-topic query (getNotifications(id) ==
  // getAllNotifications() filtered by id), so topic switches are instant.
  const notifications = useMemo(
    () => allNotifications.filter((notification) => notification.subscriptionId === subscription.id),
    [allNotifications, subscription.id],
  );
  // Opening a topic tab clears that topic's unread count
  useEffect(() => {
    if (subscription.new > 0) {
      subscriptionManager.markNotificationsRead(subscription.id);
    }
  }, [subscription.id, subscription.new]);
  if (notifications.length === 0) {
    return null;
  }
  return <NotificationList id={subscription.id} notifications={notifications} topics={topicsById([subscription])} showTopic={false} />;
};

// Custom fork: S / M / L density (header toggle) for cards and list rows
export const DENSITY = {
  S: {
    gap: 0.75,
    pad: "8px 12px",
    title: "0.9375rem",
    body: "0.875rem",
    meta: 12,
    thumb: 56,
    icon: 30,
    clamp: 3,
    rowPad: 0.5,
    rowFont: 13,
  },
  M: { gap: 1.25, pad: "12px 14px", title: "1rem", body: "0.9375rem", meta: 13, thumb: 84, icon: 40, clamp: 0, rowPad: 0.9, rowFont: 14 },
  L: {
    gap: 1.75,
    pad: "16px 18px",
    title: "1.125rem",
    body: "1.0625rem",
    meta: 14,
    thumb: 128,
    icon: 48,
    clamp: 0,
    rowPad: 1.25,
    rowFont: 15,
  },
};

// Local calendar day of a notification timestamp (seconds), e.g. "2026-10-16"
const dayKey = (timestamp) => {
  const d = new Date(timestamp * 1000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

// Notifications are already sorted newest first, so consecutive runs with the same day form a group
const groupByDay = (notifications) => {
  const groups = [];
  notifications.forEach((notification) => {
    const key = dayKey(notification.time);
    const last = groups.at(-1);
    if (last && last.key === key) {
      last.notifications.push(notification);
    } else {
      groups.push({ key, notifications: [notification] });
    }
  });
  return groups;
};

const dayLabel = (key, t) => {
  const now = Date.now() / 1000;
  if (key === dayKey(now)) {
    return t("notifications_day_today");
  }
  if (key === dayKey(now - 86400)) {
    return t("notifications_day_yesterday");
  }
  const [year, month, day] = key.split("-").map(Number);
  return new Intl.DateTimeFormat(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(
    new Date(year, month - 1, day),
  );
};

const NotificationList = (props) => {
  const { t } = useTranslation();
  const pageSize = 20;
  const { notifications } = props;
  const [snackOpen, setSnackOpen] = useState(false);
  const [maxCount, setMaxCount] = useState(pageSize);
  const [pendingDelete, setPendingDelete] = useState(null); // { title, description, ids } awaiting confirmation
  const density = DENSITY[useLiveQuery(() => prefs.density()) ?? "M"] ?? DENSITY.M;
  const view = useLiveQuery(() => prefs.listView()) ?? "cards";
  const showTopic = props.showTopic ?? true;
  const count = Math.min(notifications.length, maxCount);

  // Day groups are built from the visible (paged) slice, but deleting a day removes all of that
  // day's notifications in this list, including ones not scrolled into view yet.
  const groups = useMemo(() => groupByDay(notifications.slice(0, count)), [notifications, count]);
  const handleDeleteDayClick = (group) => {
    const ids = notifications.filter((n) => dayKey(n.time) === group.key).map((n) => n.id);
    setPendingDelete({
      title: t("notifications_delete_day_title", { day: dayLabel(group.key, t) }),
      description: t("notifications_delete_confirm_description", { count: ids.length }),
      ids,
    });
  };

  const handleConfirmDelete = async () => {
    console.log(`[Notifications] Deleting ${pendingDelete.ids.length} notification(s)`);
    await subscriptionManager.deleteNotificationsById(pendingDelete.ids);
    setPendingDelete(null);
  };

  useEffect(
    () => () => {
      setMaxCount(pageSize);
      const main = document.getElementById("main");
      if (main) {
        main.scrollTo(0, 0);
      }
    },
    [props.id],
  );

  return (
    <InfiniteScroll
      dataLength={count}
      next={() => setMaxCount((prev) => prev + pageSize)}
      hasMore={count < notifications.length}
      loader={<>Loading ...</>}
      scrollThreshold={0.7}
      scrollableTarget="main"
    >
      <Container
        maxWidth="md"
        role="list"
        aria-label={t("notifications_list")}
        sx={{
          marginTop: 1.5,
          marginBottom: "calc(24px + env(safe-area-inset-bottom))",
          paddingLeft: { xs: 1.5, sm: 2 },
          paddingRight: { xs: 1.5, sm: 2 },
        }}
      >
        <Stack spacing={1.5}>
          {groups.map((group) => (
            <Stack key={group.key} spacing={view === "list" ? 0.75 : density.gap} role="group" aria-label={dayLabel(group.key, t)}>
              <DayHeader label={dayLabel(group.key, t)} onDeleteClick={() => handleDeleteDayClick(group)} />
              {view === "list" ? (
                <Card>
                  {group.notifications.map((notification, i) => (
                    <NotificationRow
                      key={notification.id}
                      notification={notification}
                      topic={props.topics?.[notification.subscriptionId]}
                      showTopic={showTopic}
                      density={density}
                      last={i === group.notifications.length - 1}
                      onShowSnack={() => setSnackOpen(true)}
                    />
                  ))}
                </Card>
              ) : (
                group.notifications.map((notification) => (
                  <NotificationItem
                    key={notification.id}
                    notification={notification}
                    topic={showTopic ? props.topics?.[notification.subscriptionId] : null}
                    density={density}
                    onShowSnack={() => setSnackOpen(true)}
                  />
                ))
              )}
            </Stack>
          ))}
          <Snackbar
            open={snackOpen}
            autoHideDuration={3000}
            onClose={() => setSnackOpen(false)}
            message={t("notifications_copied_to_clipboard")}
          />
        </Stack>
      </Container>
      <Dialog open={!!pendingDelete} onClose={() => setPendingDelete(null)} maxWidth="xs" fullWidth>
        <DialogTitle>{pendingDelete?.title}?</DialogTitle>
        <DialogContent>
          <DialogContentText>{pendingDelete?.description}</DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPendingDelete(null)}>{t("common_cancel")}</Button>
          <Button color="error" onClick={handleConfirmDelete}>
            {t("notifications_delete")}
          </Button>
        </DialogActions>
      </Dialog>
    </InfiniteScroll>
  );
};

const DayHeader = (props) => {
  const { t } = useTranslation();
  const label = t("notifications_delete_day_title", { day: props.label });
  return (
    <Box sx={{ display: "flex", alignItems: "center", paddingLeft: 0.5, marginBottom: -0.5 }}>
      <Typography
        variant="subtitle2"
        component="h2"
        sx={{ flexGrow: 1, fontSize: 13, fontWeight: 600, color: "text.secondary", textTransform: "uppercase", letterSpacing: 0.4 }}
      >
        {props.label}
      </Typography>
      <Tooltip title={label} enterDelay={500}>
        <IconButton size="small" onClick={props.onDeleteClick} aria-label={label} sx={{ color: "text.secondary" }}>
          <DeleteDayIcon size={18} />
        </IconButton>
      </Tooltip>
    </Box>
  );
};

/**
 * Replace links with <Link/> components; this is a combination of the genius function
 * in [1] and the regex in [2].
 *
 * [1] https://github.com/facebook/react/issues/3386#issuecomment-78605760
 * [2] https://github.com/bryanwoods/autolink-js/blob/master/autolink.js#L9
 */
const autolink = (s) => {
  const parts = s.split(/(\bhttps?:\/\/[-A-Z0-9+\u0026\u2019@#/%?=()~_|!:,.;]*[-A-Z0-9+\u0026@#/%=~()_|]\b)/gi);
  for (let i = 1; i < parts.length; i += 2) {
    parts[i] = (
      <Link key={i} href={parts[i]} underline="always" target="_blank" rel="noreferrer">
        {shortUrl(parts[i])}
      </Link>
    );
  }
  return <>{parts}</>;
};

// Loaded lazily so the heavy react-remark/unified markdown stack is only fetched when a
// text/markdown notification is actually rendered (see MarkdownContent.jsx).
const MarkdownContent = lazy(() => import("./MarkdownContent"));

const NotificationBody = ({ notification }) => {
  const displayAsMarkdown = notification.content_type === "text/markdown";
  const formatted = formatMessage(notification);
  if (displayAsMarkdown) {
    return (
      <Suspense fallback={null}>
        <MarkdownContent content={formatted} />
      </Suspense>
    );
  }
  return autolink(formatted);
};

const NotificationItem = (props) => {
  const { t } = useTranslation();
  const { dateFormat, timeFormat } = usePrefCache();
  const { notification } = props;
  const { attachment } = notification;
  const date = formatDateTime(notification.time, dateFormat, timeFormat);
  const otherTags = unmatchedTags(notification.tags).filter((tag) => !isAppTag(tag));
  const app = appFromTags(notification.tags);
  const sender = senderFromTags(notification.tags);
  const density = props.density ?? DENSITY.M;
  const [expanded, setExpanded] = useState(false);
  const clamp = density.clamp && !expanded ? density.clamp : 0;
  const handleDelete = async () => {
    console.log(`[Notifications] Deleting notification ${notification.id}`);
    await subscriptionManager.deleteNotification(notification.id);
  };
  const handleMarkRead = async () => {
    console.log(`[Notifications] Marking notification ${notification.id} as read`);
    await subscriptionManager.markNotificationRead(notification.id);
  };
  const handleCopy = (s) => {
    copyToClipboard(s);
    props.onShowSnack();
  };
  const [menuAnchorEl, setMenuAnchorEl] = useState(null);
  const handleMenuAction = (action) => async () => {
    setMenuAnchorEl(null);
    await action();
  };
  const expired = attachment && attachment.expires && attachment.expires < Date.now() / 1000;
  const hasAttachmentActions = attachment && !expired;
  const hasClickAction = notification.click;
  const hasUserActions = notification.actions && notification.actions.length > 0;
  const showActions = hasAttachmentActions || hasClickAction || hasUserActions;

  return (
    <SwipeToDelete onDelete={handleDelete} label={t("notifications_delete")}>
      <Card
        role="listitem"
        aria-label={t("notifications_list_item")}
        sx={{ borderRadius: "12px", ...(props.embedded && { border: 0, borderRadius: 0 }) }}
      >
        <CardContent sx={{ display: "flex", alignItems: "flex-start", gap: 1.5, padding: `${density.pad} !important` }}>
          {app && (
            // Sender icon (app-<key> tag); rounded square like an iOS app icon
            <Box
              component="img"
              src={app.icon}
              alt={app.name}
              title={app.name}
              sx={{
                width: density.icon,
                height: density.icon,
                borderRadius: `${Math.round(density.icon / 4)}px`,
                flexShrink: 0,
                marginTop: 0.25,
                objectFit: "cover",
              }}
            />
          )}
          <Box sx={{ flexGrow: 1, minWidth: 0 }}>
            <Box sx={{ display: "flex", alignItems: "center", marginTop: -0.5 }}>
              <Typography
                sx={{ fontSize: density.meta, flexGrow: 1, display: "flex", alignItems: "center", gap: 0.5, color: "text.secondary" }}
              >
                {notification.new === 1 && (
                  <Box
                    component="span"
                    aria-label={t("notifications_new_indicator")}
                    sx={{ width: 9, height: 9, borderRadius: "50%", backgroundColor: "primary.main", flexShrink: 0, marginRight: 0.25 }}
                  />
                )}
                {props.topic && (
                  // Neutral tag; the topic's icon in its colour is the accent (homelab-look: colour as accent)
                  <Box
                    component="span"
                    sx={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 0.5,
                      fontSize: 12,
                      fontWeight: 600,
                      lineHeight: "20px",
                      px: 0.75,
                      borderRadius: "10px",
                      color: "text.primary",
                      backgroundColor: (theme) => alpha(theme.palette.text.primary, 0.08),
                      marginRight: 0.5,
                    }}
                  >
                    <TopicIcon
                      name={props.topic.style.iconName}
                      size={13}
                      strokeWidth={2.5}
                      color={inlineIconColor(props.topic.style.color)}
                    />
                    {props.topic.name}
                  </Box>
                )}
                {date}
                {sender && (
                  <Box
                    component="span"
                    title={t("notifications_from")}
                    sx={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}
                  >
                    · {sender.name}
                  </Box>
                )}
                {[1, 2, 4, 5].includes(notification.priority) && (
                  <img
                    src={priorityFiles[notification.priority]}
                    alt={t("notifications_priority_x", {
                      priority: notification.priority,
                    })}
                    style={{ height: 20 }}
                  />
                )}
              </Typography>
              <IconButton
                onClick={(ev) => setMenuAnchorEl(ev.currentTarget)}
                sx={{ marginRight: -1, color: "text.secondary" }}
                aria-label={t("action_bar_toggle_action_menu")}
              >
                <MoreVertIcon size={20} />
              </IconButton>
              <Menu
                anchorEl={menuAnchorEl}
                open={Boolean(menuAnchorEl)}
                onClose={() => setMenuAnchorEl(null)}
                anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
                transformOrigin={{ vertical: "top", horizontal: "right" }}
              >
                {notification.new === 1 && (
                  <MenuItem onClick={handleMenuAction(handleMarkRead)}>
                    <ListItemIcon>
                      <CheckIcon size={18} />
                    </ListItemIcon>
                    {t("notifications_mark_read")}
                  </MenuItem>
                )}
                <MenuItem onClick={handleMenuAction(() => handleCopy(formatMessage(notification)))}>
                  <ListItemIcon>
                    <CopyIcon size={18} />
                  </ListItemIcon>
                  {t("common_copy_to_clipboard")}
                </MenuItem>
                <MenuItem onClick={handleMenuAction(handleDelete)} sx={{ color: "error.main" }}>
                  <ListItemIcon sx={{ color: "error.main" }}>
                    <DeleteIcon size={18} />
                  </ListItemIcon>
                  {t("notifications_delete")}
                </MenuItem>
              </Menu>
            </Box>
            {notification.title && (
              <Typography
                variant="h5"
                component="div"
                role="rowheader"
                sx={{ fontSize: density.title, lineHeight: 1.35, marginTop: 0.25, marginBottom: 0.25 }}
              >
                {formatTitle(notification)}
              </Typography>
            )}
            <Typography
              variant="body1"
              onClick={density.clamp ? () => setExpanded((e) => !e) : undefined}
              sx={{
                fontSize: density.body,
                lineHeight: 1.4,
                whiteSpace: "pre-line",
                overflowX: "auto",
                ...(clamp && { display: "-webkit-box", WebkitLineClamp: clamp, WebkitBoxOrient: "vertical", overflow: "hidden" }),
              }}
            >
              <NotificationBody notification={notification} />
              {maybeActionErrors(notification)}
            </Typography>
            {attachment && <Attachment attachment={attachment} thumb={density.thumb} />}
            {otherTags.length > 0 && <TagPills tags={otherTags} />}
          </Box>
        </CardContent>
        {showActions && (
          <CardActions sx={{ paddingTop: 0, gap: 0.75, flexWrap: "wrap", px: 1.5 }}>
            {hasAttachmentActions && (
              <>
                <Tooltip title={t("notifications_attachment_copy_url_title")}>
                  <ActionButton icon={CopyLinkIcon} onClick={() => handleCopy(attachment.url)}>
                    {t("notifications_attachment_copy_url_button")}
                  </ActionButton>
                </Tooltip>
                <Tooltip
                  title={t("notifications_attachment_open_title", {
                    url: attachment.url,
                  })}
                >
                  <ActionButton icon={AttachmentOpenIcon} onClick={() => openUrl(attachment.url)}>
                    {t("notifications_attachment_open_button")}
                  </ActionButton>
                </Tooltip>
              </>
            )}
            {hasClickAction && (
              <>
                <Tooltip title={t("notifications_click_copy_url_title")}>
                  <ActionButton icon={CopyLinkIcon} onClick={() => handleCopy(notification.click)}>
                    {t("notifications_click_copy_url_button")}
                  </ActionButton>
                </Tooltip>
                <Tooltip
                  title={t("notifications_actions_open_url_title", {
                    url: notification.click,
                  })}
                >
                  <ActionButton icon={OpenLinkIcon} onClick={() => openUrl(notification.click)}>
                    {t("notifications_click_open_button")}
                  </ActionButton>
                </Tooltip>
              </>
            )}
            {hasUserActions && <UserActions notification={notification} onShowSnack={props.onShowSnack} />}
          </CardActions>
        )}
      </Card>
    </SwipeToDelete>
  );
};

// Small rounded tag pills (custom fork; was a "Tags: a, b" line)
const TagPills = ({ tags }) => (
  <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5, marginTop: 0.75 }}>
    {tags.map((tag) => (
      <Box
        key={tag}
        component="span"
        sx={{
          fontSize: 11,
          fontWeight: 600,
          lineHeight: "18px",
          px: 1,
          borderRadius: "9px",
          color: "text.secondary",
          backgroundColor: (theme) => alpha(theme.palette.text.primary, 0.07),
        }}
      >
        {tag}
      </Box>
    ))}
  </Box>
);

// Tinted button with a Lucide icon (Open link, Copy link, attachment actions)
const ActionButton = React.forwardRef(({ icon: Icon, children, ...props }, ref) => (
  <Button
    ref={ref}
    size="small"
    startIcon={<Icon size={15} />}
    {...props}
    sx={{
      ml: "0 !important",
      borderRadius: "8px",
      backgroundColor: (theme) => alpha(theme.palette.primary.main, 0.1),
      "&:hover": { backgroundColor: (theme) => alpha(theme.palette.primary.main, 0.18) },
      "& .MuiButton-startIcon": { mr: 0.5 },
    }}
  >
    {children}
  </Button>
));

// List view row (custom fork): topic badge (or sender icon), title or first line, topic, time.
// Tap to expand the full card in place.
const NotificationRow = ({ notification, topic, showTopic, density, last, onShowSnack }) => {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const app = appFromTags(notification.tags);
  const sender = senderFromTags(notification.tags);
  const headline = notification.title ? formatTitle(notification) : formatMessage(notification);
  const time = new Date(notification.time * 1000).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const badge = density.rowFont + 7;
  return (
    <Box sx={{ borderBottom: (theme) => (last ? "none" : `1px solid ${theme.palette.divider}`) }}>
      <ButtonBase
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        sx={{ display: "flex", width: "100%", alignItems: "center", gap: 1.25, px: 1.5, py: density.rowPad, textAlign: "left" }}
      >
        {app ? (
          <Box
            component="img"
            src={app.icon}
            alt={app.name}
            sx={{ width: badge, height: badge, borderRadius: `${Math.round(badge / 4)}px`, flexShrink: 0 }}
          />
        ) : (
          <TopicBadge subscription={topic?.subscription} size={badge} />
        )}
        <Box sx={{ flexGrow: 1, minWidth: 0, fontSize: density.rowFont }}>
          <Box sx={{ display: "flex", alignItems: "baseline", gap: 0.75, minWidth: 0 }}>
            {notification.new === 1 && (
              <Box
                component="span"
                aria-label={t("notifications_new_indicator")}
                sx={{ width: 7, height: 7, borderRadius: "50%", backgroundColor: "primary.main", flexShrink: 0, alignSelf: "center" }}
              />
            )}
            <Box component="span" sx={{ fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {headline}
            </Box>
          </Box>
          {density === DENSITY.L && notification.title && (
            <Box sx={{ color: "text.secondary", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: "0.9em" }}>
              {formatMessage(notification)}
            </Box>
          )}
        </Box>
        <Box
          component="span"
          title={sender ? `${t("notifications_from")}: ${sender.name}` : undefined}
          sx={{
            width: 76,
            flexShrink: 0,
            color: "text.secondary",
            fontSize: density.rowFont - 1,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {sender?.name ?? ""}
        </Box>
        <Box
          component="span"
          sx={{
            width: 58,
            textAlign: "right",
            color: "text.secondary",
            fontSize: density.rowFont - 1,
            flexShrink: 0,
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {time}
        </Box>
      </ButtonBase>
      {open && (
        <Box sx={{ borderTop: (theme) => `1px dashed ${theme.palette.divider}` }}>
          <NotificationItem notification={notification} topic={null} density={DENSITY.M} embedded onShowSnack={onShowSnack} />
        </Box>
      )}
    </Box>
  );
};

const Attachment = (props) => {
  const { t } = useTranslation();
  const { dateFormat, timeFormat } = usePrefCache();
  const { attachment } = props;
  const expired = attachment.expires && attachment.expires < Date.now() / 1000;
  const expires = attachment.expires && attachment.expires > Date.now() / 1000;
  const displayableImage = !expired && isImage(attachment);

  // Unexpired image
  if (displayableImage) {
    return <Image attachment={attachment} thumb={props.thumb} />;
  }

  // Anything else: Show box
  const infos = [];
  if (attachment.size) {
    infos.push(formatBytes(attachment.size));
  }
  if (expires) {
    infos.push(
      t("notifications_attachment_link_expires", {
        date: formatDateTime(attachment.expires, dateFormat, timeFormat),
      }),
    );
  }
  if (expired) {
    infos.push(t("notifications_attachment_link_expired"));
  }
  const maybeInfoText =
    infos.length > 0 ? (
      <>
        <br />
        {infos.join(", ")}
      </>
    ) : null;

  // If expired, just show infos without click target
  if (expired) {
    return (
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          marginTop: 2,
          padding: 1,
          borderRadius: "4px",
        }}
      >
        <AttachmentIcon type={attachment.type} />
        <Typography variant="body2" sx={{ marginLeft: 1, textAlign: "left", color: "text.primary" }}>
          <b>{attachment.name}</b>
          {maybeInfoText}
        </Typography>
      </Box>
    );
  }

  // Not expired
  return (
    <ButtonBase
      sx={{
        marginTop: 2,
      }}
    >
      <Link
        href={attachment.url}
        target="_blank"
        rel="noopener"
        underline="none"
        sx={{
          display: "flex",
          alignItems: "center",
          padding: 1,
          borderRadius: "4px",
          "&:hover": {
            backgroundColor: "rgba(0, 0, 0, 0.05)",
          },
        }}
      >
        <AttachmentIcon type={attachment.type} />
        <Typography variant="body2" sx={{ marginLeft: 1, textAlign: "left", color: "text.primary" }}>
          <b>{attachment.name}</b>
          {maybeInfoText}
        </Typography>
      </Link>
    </ButtonBase>
  );
};

const Image = (props) => {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Box
        component="img"
        src={props.attachment.url}
        loading="lazy"
        alt={t("notifications_attachment_image")}
        onClick={() => setOpen(true)}
        sx={{
          display: "block",
          marginTop: 1,
          borderRadius: "10px",
          width: props.thumb ?? 84,
          height: props.thumb ?? 84,
          objectFit: "cover",
          cursor: "zoom-in",
          backgroundColor: (theme) => alpha(theme.palette.text.primary, 0.06),
        }}
      />
      <Modal open={open} onClose={() => setOpen(false)} slots={{ backdrop: LightboxBackdrop }}>
        <Fade in={open}>
          <Box onClick={() => setOpen(false)} sx={{ position: "absolute", inset: 0, outline: "none", cursor: "zoom-out" }}>
            <Box
              component="img"
              src={props.attachment.url}
              alt={t("notifications_attachment_image")}
              loading="lazy"
              sx={{
                maxWidth: 1,
                maxHeight: 1,
                position: "absolute",
                top: "50%",
                left: "50%",
                transform: "translate(-50%, -50%)",
                padding: 4,
                boxSizing: "border-box",
              }}
            />
            <IconButton
              aria-label={t("common_close")}
              onClick={() => setOpen(false)}
              sx={{
                position: "absolute",
                top: "calc(12px + env(safe-area-inset-top))",
                right: 12,
                color: "#fff",
                backgroundColor: "rgba(0,0,0,0.45)",
                "&:hover": { backgroundColor: "rgba(0,0,0,0.6)" },
              }}
            >
              <CloseLightboxIcon size={22} />
            </IconButton>
          </Box>
        </Fade>
      </Modal>
    </>
  );
};

const UserActions = (props) => (
  <>
    {props.notification.actions.map((action) => (
      <UserAction key={action.id} notification={props.notification} action={action} onShowSnack={props.onShowSnack} />
    ))}
  </>
);

const ACTION_PROGRESS_ONGOING = 1;
const ACTION_PROGRESS_SUCCESS = 2;
const ACTION_PROGRESS_FAILED = 3;

const ACTION_LABEL_SUFFIX = {
  [ACTION_PROGRESS_ONGOING]: " …",
  [ACTION_PROGRESS_SUCCESS]: " ✔",
  [ACTION_PROGRESS_FAILED]: " ❌",
};

const updateActionStatus = (notification, action, progress, error) => {
  subscriptionManager.updateNotification({
    ...notification,
    actions: notification.actions.map((a) => (a.id === action.id ? { ...a, progress, error } : a)),
  });
};

const clearNotification = async (notification) => {
  console.log(`[Notifications] Clearing notification ${notification.id}`);
  const subscription = await subscriptionManager.get(notification.subscriptionId);
  if (subscription) {
    await notifier.cancel(subscription, notification);
  }
  await subscriptionManager.markNotificationRead(notification.id);
};

const performHttpAction = async (notification, action) => {
  console.log(`[Notifications] Performing HTTP user action`, action);
  try {
    updateActionStatus(notification, action, ACTION_PROGRESS_ONGOING, null);
    const response = await fetch(action.url, {
      method: action.method ?? "POST",
      headers: action.headers ?? {},
      // This must not null-coalesce to a non nullish value. Otherwise, the fetch API
      // will reject it for "having a body"
      body: action.body,
    });
    console.log(`[Notifications] HTTP user action response`, response);
    const success = response.status >= 200 && response.status <= 299;
    if (success) {
      updateActionStatus(notification, action, ACTION_PROGRESS_SUCCESS, null);
      if (action.clear) {
        await clearNotification(notification);
      }
    } else {
      updateActionStatus(notification, action, ACTION_PROGRESS_FAILED, `${action.label}: Unexpected response HTTP ${response.status}`);
    }
  } catch (e) {
    console.log(`[Notifications] HTTP action failed`, e);
    updateActionStatus(notification, action, ACTION_PROGRESS_FAILED, `${action.label}: ${e} Check developer console for details.`);
  }
};

const UserAction = (props) => {
  const { t } = useTranslation();
  const { notification } = props;
  const { action } = props;
  if (action.action === ACTION_BROADCAST) {
    return (
      <Tooltip title={t("notifications_actions_not_supported")}>
        <span>
          <Button disabled aria-label={t("notifications_actions_not_supported")}>
            {action.label}
          </Button>
        </span>
      </Tooltip>
    );
  }
  if (action.action === ACTION_VIEW) {
    const handleClick = () => {
      openUrl(action.url);
      if (action.clear) {
        clearNotification(notification);
      }
    };
    return (
      <Tooltip title={t("notifications_actions_open_url_title", { url: action.url })}>
        <Button
          onClick={handleClick}
          aria-label={t("notifications_actions_open_url_title", {
            url: action.url,
          })}
        >
          {action.label}
        </Button>
      </Tooltip>
    );
  }
  if (action.action === ACTION_HTTP) {
    const method = action.method ?? "POST";
    const label = action.label + (ACTION_LABEL_SUFFIX[action.progress ?? 0] ?? "");
    return (
      <Tooltip
        title={t("notifications_actions_http_request_title", {
          method,
          url: action.url,
        })}
      >
        <Button
          onClick={() => performHttpAction(notification, action)}
          aria-label={t("notifications_actions_http_request_title", {
            method,
            url: action.url,
          })}
        >
          {label}
        </Button>
      </Tooltip>
    );
  }
  if (action.action === ACTION_COPY) {
    const handleClick = async () => {
      await copyToClipboard(action.value);
      props.onShowSnack();
      if (action.clear) {
        await clearNotification(notification);
      }
    };
    return (
      <Tooltip title={t("common_copy_to_clipboard")}>
        <Button onClick={handleClick} aria-label={t("common_copy_to_clipboard")}>
          {action.label}
        </Button>
      </Tooltip>
    );
  }
  return null; // Others
};

const Loading = () => {
  const { t } = useTranslation();
  return (
    <VerticallyCenteredContainer>
      <Typography variant="h5" color="text.secondary" align="center" sx={{ paddingBottom: 1 }}>
        <CircularProgress disableShrink sx={{ marginBottom: 1 }} />
        <br />
        {t("notifications_loading")}
      </Typography>
    </VerticallyCenteredContainer>
  );
};

// Render nothing until a load takes at least `delayMs`, so the centered spinner only shows on
// genuinely slow loads -- normal sub-frame IndexedDB reads don't flash it on every remount.
const DeferredLoading = ({ delayMs = 250 }) => {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setShow(true), delayMs);
    return () => clearTimeout(timer);
  }, [delayMs]);
  return show ? <Loading /> : null;
};
