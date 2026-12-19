// Custom fork: every topic has a colour and a Lucide icon. The user can pick both per subscription
// (stored on the subscription record as `color` and `icon`, see SubscriptionManager.setTopicStyle);
// otherwise a default is used, so every tab and card looks the same way.
import {
  Activity,
  Bell,
  Bot,
  Brain,
  Calendar,
  Camera,
  Car,
  Cloud,
  Database,
  DollarSign,
  Droplets,
  GitBranch,
  HeartPulse,
  House,
  Info,
  Mail,
  Package,
  Plane,
  Server,
  Shield,
  Sun,
  Terminal,
  TriangleAlert,
  Zap,
} from "lucide-react";

export const TOPIC_COLORS = ["#c1121f", "#d97351", "#d4a017", "#2f8f6b", "#0e8a9a", "#46668e", "#554d5e", "#7a5cc7", "#c2408a", "#4b5563"];

export const TOPIC_ICONS = {
  bell: Bell,
  info: Info,
  "triangle-alert": TriangleAlert,
  bot: Bot,
  brain: Brain,
  plane: Plane,
  server: Server,
  house: House,
  zap: Zap,
  shield: Shield,
  activity: Activity,
  database: Database,
  cloud: Cloud,
  calendar: Calendar,
  mail: Mail,
  "dollar-sign": DollarSign,
  "heart-pulse": HeartPulse,
  car: Car,
  sun: Sun,
  droplets: Droplets,
  package: Package,
  "git-branch": GitBranch,
  terminal: Terminal,
  camera: Camera,
};

// Defaults for well-known topics, keyed by lower-case topic name (or display name)
const KNOWN = {
  alerts: { color: "#c1121f", icon: "triangle-alert" },
  info: { color: "#46668e", icon: "info" },
  claude: { color: "#d97351", icon: "bot" },
  cortex: { color: "#2f8f6b", icon: "brain" },
  aircraft: { color: "#7a5cc7", icon: "plane" },
};

const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 1000003, 7);

export const defaultTopicStyle = (subscription) => {
  const known = KNOWN[subscription.topic?.toLowerCase()] ?? KNOWN[subscription.displayName?.toLowerCase()];
  if (known) {
    return known;
  }
  return { color: TOPIC_COLORS[hash(subscription.topic ?? "") % TOPIC_COLORS.length], icon: "bell" };
};

/** Resolved style of a subscription: { color, iconName, Icon, custom } */
export const topicStyle = (subscription) => {
  const def = defaultTopicStyle(subscription);
  const color = subscription.color || def.color;
  const iconName = TOPIC_ICONS[subscription.icon] ? subscription.icon : def.icon;
  return { color, iconName, Icon: TOPIC_ICONS[iconName], custom: !!(subscription.color || subscription.icon) };
};
