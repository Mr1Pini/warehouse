import { useParams } from "react-router-dom";
import { PageHeader, QueryView } from "../../shared/ui";
import { useUser } from "./api";
import { UserForm } from "./UserForm";

const backTo = { to: "/users", label: "До працівників" };

export function UserFormPage() {
  const { id } = useParams();
  const userQuery = useUser(id);

  if (!id) {
    return (
      <>
        <PageHeader title="Новий працівник" description="Передайте працівнику email і пароль для входу" backTo={backTo} />
        <UserForm />
      </>
    );
  }

  return (
    <>
      <PageHeader title="Редагування працівника" backTo={backTo} />
      <QueryView query={userQuery}>{(user) => <UserForm key={user.id} user={user} />}</QueryView>
    </>
  );
}
