import * as React from "react";
import { DynamicIcon } from "lucide-react/dynamic";
import { TOPIC_ICONS } from "../app/topicStyle";

// Custom fork: a topic's Lucide icon. The common ones are bundled (instant); any other Lucide icon
// is loaded on demand (one small chunk each, not precached), with an empty box of the same size
// while it loads.
const TopicIcon = ({ name, size = 16, ...props }) => {
  const Static = TOPIC_ICONS[name];
  if (Static) {
    return <Static size={size} {...props} />;
  }
  return (
    <DynamicIcon
      name={name}
      size={size}
      {...props}
      fallback={() => <span style={{ display: "inline-block", width: size, height: size }} />}
    />
  );
};

export default TopicIcon;
