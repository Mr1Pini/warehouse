import { roleLabels } from "../../shared/domain";
import type { User } from "../../shared/domain";
import { formatDate } from "../../shared/lib/format";
import { Badge, Card, DataTable, LinkButton, PageHeader, QueryView, TextLink } from "../../shared/ui";
import type { Column } from "../../shared/ui";
import { useUsers } from "./api";

const columns: Column<User>[] = [
  {
    key: "name",
    header: "Працівник",
    render: (user) => (
      <div className="flex flex-col">
        <span className="font-medium">{user.full_name}</span>
        <span className="text-xs text-ink-500">{user.email}</span>
      </div>
    ),
  },
  { key: "role", header: "Роль", render: (user) => roleLabels[user.role] },
  { key: "state", header: "Доступ", render: (user) => (user.is_active ? <Badge tone="success">Активний</Badge> : <Badge>Вимкнено</Badge>) },
  { key: "created", header: "Додано", render: (user) => formatDate(user.created_at) },
  {
    key: "actions",
    header: <span className="sr-only">Дії</span>,
    render: (user) => (
      <TextLink to={`/users/${user.id}/edit`} className="text-sm">
        Змінити
      </TextLink>
    ),
  },
];

export function UsersPage() {
  const usersQuery = useUsers();

  return (
    <>
      <PageHeader
        title="Працівники"
        description="Бариста веде зміну, менеджер керує закупівлями й аналітикою, адміністратор - доступами"
        actions={
          <LinkButton to="/users/new" icon="plus">
            Додати працівника
          </LinkButton>
        }
      />
      <Card flush>
        <QueryView query={usersQuery}>
          {(users) => <DataTable caption="Працівники" columns={columns} rows={users} empty="Працівників немає" />}
        </QueryView>
      </Card>
    </>
  );
}
