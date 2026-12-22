import { LinkButton, StateMessage } from "../../shared/ui";

export function NotFoundPage() {
  return (
    <StateMessage kind="empty" isPageTitle title="Сторінку не знайдено">
      <p className="mb-4">Можливо, посилання застаріло або запис видалено.</p>
      <LinkButton to="/" variant="secondary" size="sm">
        На головну
      </LinkButton>
    </StateMessage>
  );
}
