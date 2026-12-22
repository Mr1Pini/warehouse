import { memo } from "react";
import { Link } from "react-router-dom";
import { cx } from "../../shared/lib/cx";
import { Icon, iconButtonClassName } from "../../shared/ui";
import { useUnreadCount } from "../notifications";

const MAX_BADGE_COUNT = 99;

export const NotificationBell = memo(function NotificationBell() {
  const { data: unread = 0 } = useUnreadCount();
  const label = unread > 0 ? `Сповіщення, непрочитаних: ${unread}` : "Сповіщення";

  return (
    <Link to="/notifications" aria-label={label} title={label} className={cx(iconButtonClassName("surface"), "relative")}>
      <Icon name="notifications" />
      {unread > 0 && (
        <span className="absolute right-1 top-1 min-w-5 rounded-full bg-status-danger px-1 text-center text-xs font-semibold leading-5 text-white">
          {Math.min(unread, MAX_BADGE_COUNT)}
        </span>
      )}
    </Link>
  );
});
