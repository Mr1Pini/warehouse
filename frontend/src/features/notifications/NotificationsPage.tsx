import { useState } from "react";
import { Link } from "react-router-dom";
import { queryKeys } from "../../shared/api/queryKeys";
import { useRefreshingMutation } from "../../shared/api/useRefreshingMutation";
import { MANAGEMENT_ROLES } from "../../shared/domain";
import type { NotificationKind } from "../../shared/domain";
import type { Notification } from "../../shared/domain";
import { cx } from "../../shared/lib/cx";
import { formatDate, formatDateTime, formatQuantity, joinMeta } from "../../shared/lib/format";
import { Badge, Button, Card, Icon, LinkButton, PageHeader, Pagination, QueryView, SegmentedControl, StateMessage, rowToneClasses } from "../../shared/ui";
import type { BadgeTone, IconName } from "../../shared/ui";
import { useAuth } from "../auth";
import { markAllNotificationsRead, markNotificationRead, useNotifications } from "./api";

type ReadFilter = "UNREAD" | "ALL";

interface KindPresentation {
  label: string;
  icon: IconName;
  tone: BadgeTone;
}

const filterOptions: { value: ReadFilter; label: string }[] = [
  { value: "UNREAD", label: "Непрочитані" },
  { value: "ALL", label: "Усі" },
];

const emptyTitles: Record<ReadFilter, string> = { UNREAD: "Непрочитаних сповіщень немає", ALL: "Сповіщень ще не було" };

const notificationKeys = [queryKeys.notifications];

const kindPresentations: Record<NotificationKind, KindPresentation> = {
  DEFICIT: { label: "Дефіцит", icon: "alert", tone: "danger" },
  EXPIRY: { label: "Термін", icon: "clock", tone: "warning" },
};

function notificationDetails(notification: Notification): string {
  const { product, batch } = notification;
  if (notification.kind === "EXPIRY" && batch) {
    const expiry = batch.expires_at ? `, придатна до ${formatDate(batch.expires_at)}` : "";
    return `у партії ${formatQuantity(batch.remaining_qty, product.unit)}${expiry}`;
  }
  return `зараз ${formatQuantity(product.quantity, product.unit)}, поріг ${formatQuantity(product.min_threshold, product.unit)}`;
}

export function NotificationsPage() {
  const { hasRole } = useAuth();
  const canOrder = hasRole(MANAGEMENT_ROLES);
  const [filter, setFilter] = useState<ReadFilter>("UNREAD");
  const [page, setPage] = useState(1);
  const notificationsQuery = useNotifications({ unread: filter === "UNREAD", page });
  const markRead = useRefreshingMutation(markNotificationRead, notificationKeys);
  const markAll = useRefreshingMutation(markAllNotificationsRead, notificationKeys);
  const isLastUnreadOnPage = filter === "UNREAD" && notificationsQuery.data?.items.length === 1;

  const markOneRead = (id: string) =>
    markRead.mutate(id, {
      onSuccess: () => {
        if (isLastUnreadOnPage && page > 1) {
          setPage(page - 1);
        }
      },
    });

  const renderNotification = (notification: Notification) => {
    const presentation = kindPresentations[notification.kind];
    return (
      <li key={notification.id} className={cx("flex flex-wrap items-start gap-3 px-4 py-3 sm:px-5", !notification.is_read && rowToneClasses.danger)}>
        <span className={notification.is_read ? "text-ink-400" : "text-status-danger"}>
          <Icon name={presentation.icon} />
        </span>
        <div className="min-w-0 flex-1">
          <p className={cx("flex flex-wrap items-center gap-2 text-sm", !notification.is_read && "font-medium")}>
            <Badge tone={presentation.tone}>{presentation.label}</Badge>
            <Link to={`/products/${notification.product.id}`} className="hover:underline">
              {notification.message}
            </Link>
          </p>
          <p className="text-xs text-ink-500">{joinMeta(formatDateTime(notification.created_at), notificationDetails(notification))}</p>
        </div>
        {!notification.is_read && (
          <Button variant="ghost" size="sm" onClick={() => markOneRead(notification.id)}>
            Прочитано
          </Button>
        )}
      </li>
    );
  };

  return (
    <>
      <PageHeader
        title="Сповіщення"
        description="Дефіцит і терміни придатності. Сповіщення закривається само, коли запас поповнено або партію списано"
        actions={
          <>
            {canOrder && (
              <LinkButton to="/orders" variant="secondary" icon="orders">
                Дозамовити
              </LinkButton>
            )}
            <Button variant="secondary" icon="check" loading={markAll.isPending} onClick={() => markAll.mutate(undefined, { onSuccess: () => setPage(1) })}>
              Прочитати всі
            </Button>
          </>
        }
      />
      <Card flush>
        <div className="border-b border-ink-100 p-4">
          <SegmentedControl
            label="Показати"
            options={filterOptions}
            value={filter}
            onChange={(value) => {
              setFilter(value);
              setPage(1);
            }}
          />
        </div>
        <QueryView query={notificationsQuery}>
          {(result) =>
            result.items.length === 0 ? (
              <StateMessage kind="empty" title={emptyTitles[filter]} />
            ) : (
              <>
                <ul className="divide-y divide-ink-100">{result.items.map(renderNotification)}</ul>
                <Pagination page={result.page} totalPages={result.total_pages} total={result.total} onChange={setPage} />
              </>
            )
          }
        </QueryView>
      </Card>
    </>
  );
}
