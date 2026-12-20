import {
  AppBar,
  Toolbar,
  ButtonBase,
  Typography,
  Box,
  MenuItem,
  Button,
  Divider,
  ListItemIcon,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
} from "@mui/material";
import {
  EllipsisVertical as MoreVertIcon,
  Bell as NotificationsIcon,
  BellOff as NotificationsOffIcon,
  RotateCw as RefreshIcon,
  CircleUserRound as AccountCircleIcon,
  LogOut as Logout,
  User as Person,
  Settings,
  Trash2 as ClearIcon,
  Plus as AddIcon,
  CircleMinus as UnsubscribeIcon,
  LayoutGrid,
  List,
  CalendarX,
  LogIn,
} from "lucide-react";
import * as React from "react";
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useLiveQuery } from "dexie-react-hooks";
import session from "../app/Session";
import subscriptionManager from "../app/SubscriptionManager";
import routes from "./routes";
import { useVersionTap } from "../app/appUpdate";
import db from "../app/db";
import { topicDisplayName } from "../app/utils";
import { fadeNavigate } from "../app/transition";
import accountApi from "../app/AccountApi";
import prefs from "../app/Prefs";
import { UnauthorizedError } from "../app/errors";
import PopupMenu from "./PopupMenu";
import SubscribeDialog from "./SubscribeDialog";
import TopicFilter from "./TopicFilter";
import { useIsLaunchedPWA } from "./hooks";
import { look } from "./theme";

/**
 * Header (custom fork): theme-coloured bar with a large "Notifications" title and the version;
 * account, Settings and the menu on the right. Second row: topic filter drop-down, S/M/L density,
 * Cards/List and Delete. Replaces the sidebar and the old topic tab row.
 */
const ActionBar = (props) => {
  const { t } = useTranslation();
  const [versionLabel, onVersionTap] = useVersionTap();
  const navigate = useNavigate();
  const location = useLocation();
  const onSettings = location.pathname === routes.settings || location.pathname === routes.account;
  const showToolbar = !onSettings && props.subscriptions?.length > 0;
  // The header's height varies (toolbar row, safe area), so publish it for HeaderSpacer in App.jsx
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(() => document.documentElement.style.setProperty("--header-height", `${el.offsetHeight}px`));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return (
    <AppBar ref={ref} position="fixed" sx={{ paddingTop: "env(safe-area-inset-top)" }}>
      <Toolbar disableGutters sx={{ minHeight: `${look.headerHeight}px !important`, px: 2, py: 1, gap: 1, alignItems: "center" }}>
        <Box sx={{ flexGrow: 1, minWidth: 0 }}>
          <Typography
            component="button"
            onClick={() => navigate(routes.app)}
            sx={{
              display: "block",
              color: "inherit",
              background: "none",
              border: 0,
              p: 0,
              cursor: "pointer",
              fontSize: 28,
              fontWeight: 800,
              letterSpacing: "-0.5px",
              lineHeight: 1.1,
              whiteSpace: "nowrap",
            }}
          >
            {onSettings ? t("action_bar_settings") : t("action_bar_title")}
          </Typography>
          <Typography
            component="button"
            type="button"
            title="Check for a new version"
            onClick={onVersionTap}
            sx={{
              display: "block",
              color: "inherit",
              opacity: 0.75,
              fontSize: 11,
              fontWeight: 600,
              fontVariantNumeric: "tabular-nums",
              background: "none",
              border: 0,
              cursor: "pointer",
              p: 0,
            }}
          >
            {versionLabel}
          </Typography>
        </Box>
        <Glass>
          <ProfileIcon />
          <GlassButton label={t("action_bar_settings")} onClick={() => navigate(routes.settings)} active={onSettings}>
            <Settings size={18} />
          </GlassButton>
          <AppMenu subscriptions={props.subscriptions} selected={props.selected} />
        </Glass>
      </Toolbar>
      {showToolbar && (
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, px: 2, pb: 1.5, pt: 0.5 }}>
          <TopicFilter subscriptions={props.subscriptions} selected={props.selected} />
          <Box sx={{ flexGrow: 1 }} />
          <DensityToggle />
          <Glass>
            <ViewToggle />
            <DeleteMenu subscriptions={props.subscriptions} selected={props.selected} />
          </Glass>
        </Box>
      )}
    </AppBar>
  );
};

// Translucent white pill on the header colour, holding small round buttons
const Glass = ({ children }) => (
  <Box
    sx={{
      display: "flex",
      alignItems: "center",
      gap: "2px",
      p: "3px",
      borderRadius: "20px",
      backgroundColor: "rgba(255,255,255,0.18)",
      border: "1px solid rgba(255,255,255,0.25)",
      flexShrink: 0,
    }}
  >
    {children}
  </Box>
);

const GlassButton = ({ label, active, onClick, children, width = 32 }) => (
  <ButtonBase
    onClick={onClick}
    aria-label={label}
    aria-pressed={active}
    title={label}
    sx={{
      width,
      height: 30,
      borderRadius: "15px",
      color: active ? "header.main" : "#fff",
      backgroundColor: active ? "#fff" : "transparent",
      fontSize: 12,
      fontWeight: 700,
      transition: "background-color 120ms",
    }}
  >
    {children}
  </ButtonBase>
);

const DensityToggle = () => {
  const { t } = useTranslation();
  const density = useLiveQuery(() => prefs.density()) ?? "M";
  return (
    <Glass>
      {["S", "M", "L"].map((d) => (
        <GlassButton
          key={d}
          width={26}
          label={t("action_bar_density", { size: d })}
          active={density === d}
          onClick={() => prefs.setDensity(d)}
        >
          {d}
        </GlassButton>
      ))}
    </Glass>
  );
};

const ViewToggle = () => {
  const { t } = useTranslation();
  const view = useLiveQuery(() => prefs.listView()) ?? "cards";
  return (
    <>
      <GlassButton label={t("action_bar_view_cards")} active={view === "cards"} onClick={() => prefs.setListView("cards")}>
        <LayoutGrid size={17} />
      </GlassButton>
      <GlassButton label={t("action_bar_view_list")} active={view === "list"} onClick={() => prefs.setListView("list")}>
        <List size={17} />
      </GlassButton>
    </>
  );
};

// Delete menu: everything in the current topic (or all topics), or everything except today's
const DeleteMenu = ({ subscriptions, selected }) => {
  const { t } = useTranslation();
  const [anchorEl, setAnchorEl] = useState(null);
  const [confirm, setConfirm] = useState(null); // "all" | "beforeToday"
  const scope = selected ? `"${topicDisplayName(selected)}"` : t("action_bar_delete_scope_all");
  const handleDelete = async () => {
    const targets = selected ? [selected] : subscriptions;
    if (confirm === "all") {
      await Promise.all(targets.map((s) => subscriptionManager.deleteNotifications(s.id)));
    } else {
      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);
      const before = Math.floor(startOfToday.getTime() / 1000);
      await Promise.all(targets.map((s) => subscriptionManager.deleteNotificationsBefore(s.id, before)));
    }
    setConfirm(null);
  };
  return (
    <>
      <GlassButton label={t("notifications_delete")} active={!!anchorEl} onClick={(ev) => setAnchorEl(ev.currentTarget)}>
        <ClearIcon size={17} />
      </GlassButton>
      <PopupMenu horizontal="right" anchorEl={anchorEl} open={!!anchorEl} onClose={() => setAnchorEl(null)}>
        <MenuItem onClick={() => setConfirm("all")}>
          <ListItemIcon sx={{ color: "error.main" }}>
            <ClearIcon size={18} />
          </ListItemIcon>
          {t("action_bar_delete_all", { scope })}
        </MenuItem>
        <MenuItem onClick={() => setConfirm("beforeToday")}>
          <ListItemIcon sx={{ color: "error.main" }}>
            <CalendarX size={18} />
          </ListItemIcon>
          {t("action_bar_delete_before_today")}
        </MenuItem>
      </PopupMenu>
      <Dialog open={!!confirm} onClose={() => setConfirm(null)} maxWidth="xs" fullWidth>
        <DialogTitle>{confirm === "all" ? t("action_bar_delete_all", { scope }) : t("action_bar_delete_before_today")}?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            {confirm === "all"
              ? t("action_bar_delete_all_description", { scope })
              : t("action_bar_delete_before_today_description", { scope })}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirm(null)}>{t("common_cancel")}</Button>
          <Button color="error" onClick={handleDelete}>
            {t("notifications_delete")}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

// The ⋮ menu: topic actions (mute, unsubscribe) on a topic, plus subscribe and reload
const AppMenu = ({ subscriptions, selected }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const isLaunchedPWA = useIsLaunchedPWA();
  const [anchorEl, setAnchorEl] = useState(null);
  const [subscribeDialogKey, setSubscribeDialogKey] = useState(0);
  const [subscribeDialogOpen, setSubscribeDialogOpen] = useState(false);

  const handleSubscribeReset = () => {
    setSubscribeDialogOpen(false);
    setSubscribeDialogKey((prev) => prev + 1);
  };

  const handleSubscribeSubmit = (subscription) => {
    console.log(`[ActionBar] New subscription: ${subscription.id}`, subscription);
    handleSubscribeReset();
    navigate(routes.forSubscription(subscription));
  };

  const handleToggleMute = async () => {
    await subscriptionManager.setMutedUntil(selected.id, selected.mutedUntil ? 0 : 1); // 1 = muted indefinitely
  };

  const handleUnsubscribe = async () => {
    console.log(`[ActionBar] Unsubscribing from ${selected.id}`, selected);
    await subscriptionManager.remove(selected);
    if (session.exists() && !selected.internal) {
      try {
        await accountApi.deleteSubscription(selected.baseUrl, selected.topic);
      } catch (e) {
        console.log(`[ActionBar] Error unsubscribing`, e);
        if (e instanceof UnauthorizedError) {
          await session.resetAndRedirect(routes.login);
        }
      }
    }
    navigate(routes.app);
  };

  // A plain reload would just serve the precached PWA shell, so purge the service worker caches first
  const handleReload = async () => {
    try {
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((key) => caches.delete(key)));
      }
    } catch (e) {
      console.warn("[ActionBar] Error clearing caches during reload", e);
    } finally {
      window.location.reload();
    }
  };

  return (
    <>
      <GlassButton label={t("action_bar_toggle_action_menu")} active={!!anchorEl} onClick={(ev) => setAnchorEl(ev.currentTarget)}>
        <MoreVertIcon size={18} />
      </GlassButton>
      <PopupMenu horizontal="right" anchorEl={anchorEl} open={!!anchorEl} onClose={() => setAnchorEl(null)}>
        {selected && (
          <MenuItem onClick={handleToggleMute}>
            <ListItemIcon>{selected.mutedUntil ? <NotificationsIcon size={18} /> : <NotificationsOffIcon size={18} />}</ListItemIcon>
            {selected.mutedUntil ? t("action_bar_unmute_notifications") : t("action_bar_mute_notifications")}
          </MenuItem>
        )}
        {selected && (
          <MenuItem onClick={handleUnsubscribe}>
            <ListItemIcon>
              <UnsubscribeIcon size={18} />
            </ListItemIcon>
            {t("action_bar_unsubscribe")}
          </MenuItem>
        )}
        {selected && <Divider />}
        <MenuItem onClick={() => setSubscribeDialogOpen(true)}>
          <ListItemIcon>
            <AddIcon size={18} />
          </ListItemIcon>
          {t("nav_button_subscribe")}
        </MenuItem>
        {isLaunchedPWA && (
          <MenuItem onClick={handleReload}>
            <ListItemIcon>
              <RefreshIcon size={18} />
            </ListItemIcon>
            {t("action_bar_reload")}
          </MenuItem>
        )}
      </PopupMenu>
      <SubscribeDialog
        key={`subscribeDialog${subscribeDialogKey}`} // Resets dialog when canceled/closed
        open={subscribeDialogOpen}
        subscriptions={subscriptions}
        onCancel={handleSubscribeReset}
        onSuccess={handleSubscribeSubmit}
      />
    </>
  );
};

const ProfileIcon = () => {
  const { t } = useTranslation();
  const [anchorEl, setAnchorEl] = useState(null);
  const open = Boolean(anchorEl);
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await accountApi.logout();
      await db().delete();
    } finally {
      await session.resetAndRedirect(routes.app, { fade: true });
    }
  };

  return (
    <>
      {session.exists() && (
        <GlassButton label={t("action_bar_profile_title")} active={open} onClick={(ev) => setAnchorEl(ev.currentTarget)}>
          <AccountCircleIcon size={18} />
        </GlassButton>
      )}
      {!session.exists() && config.enable_login && (
        <GlassButton label={t("action_bar_sign_in")} onClick={() => fadeNavigate(navigate, routes.login)}>
          <LogIn size={18} />
        </GlassButton>
      )}
      <PopupMenu horizontal="right" anchorEl={anchorEl} open={open} onClose={() => setAnchorEl(null)}>
        <MenuItem onClick={() => navigate(routes.account)}>
          <ListItemIcon>
            <Person size={18} />
          </ListItemIcon>
          <b>{session.username()}</b>
        </MenuItem>
        <Divider />
        <MenuItem onClick={handleLogout}>
          <ListItemIcon>
            <Logout size={18} />
          </ListItemIcon>
          {t("action_bar_profile_logout")}
        </MenuItem>
      </PopupMenu>
    </>
  );
};

export default ActionBar;
