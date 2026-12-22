import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useNavigate } from "react-router-dom";
import { queryKeys } from "../../shared/api/queryKeys";
import { useRefreshingMutation } from "../../shared/api/useRefreshingMutation";
import { labelOptions, ROLES, roleLabels } from "../../shared/domain";
import type { User } from "../../shared/domain";
import { Button, Card, Checkbox, Field, MutationError, SegmentedControl, TextInput } from "../../shared/ui";
import { useAuth } from "../auth";
import { createUser, updateUser } from "./api";
import type { UserInput } from "./api";

const MIN_PASSWORD_LENGTH = 8;
const MIN_NAME_LENGTH = 2;

const roleOptions = labelOptions(roleLabels);

const baseSchema = {
  full_name: z.string().trim().min(MIN_NAME_LENGTH, `Ім'я має містити щонайменше ${MIN_NAME_LENGTH} символи`),
  email: z.string().trim().toLowerCase().email("Некоректний email"),
  role: z.enum(ROLES),
  is_active: z.boolean(),
};

const createSchema = z.object({ ...baseSchema, password: z.string().min(MIN_PASSWORD_LENGTH, `Щонайменше ${MIN_PASSWORD_LENGTH} символів`) });
const editSchema = z.object({
  ...baseSchema,
  password: z.string().refine((value) => value === "" || value.length >= MIN_PASSWORD_LENGTH, `Щонайменше ${MIN_PASSWORD_LENGTH} символів`),
});

type UserValues = z.infer<typeof editSchema>;

export interface UserFormProps {
  user?: User;
}

export function UserForm({ user }: UserFormProps) {
  const navigate = useNavigate();
  const { user: currentUser } = useAuth();
  const isSelf = Boolean(user && user.id === currentUser?.id);
  const mutation = useRefreshingMutation(
    (input: UserInput) => (user ? updateUser(user.id, input) : createUser({ ...input, password: input.password ?? "" })),
    [queryKeys.users, queryKeys.me],
  );

  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<UserValues>({
    resolver: zodResolver(user ? editSchema : createSchema),
    defaultValues: {
      full_name: user?.full_name ?? "",
      email: user?.email ?? "",
      role: user?.role ?? "BARISTA",
      is_active: user?.is_active ?? true,
      password: "",
    },
    mode: "onTouched",
  });

  const onSubmit = handleSubmit(({ password, is_active, ...values }) => {
    const input = user ? { ...values, is_active, password: password || undefined } : { ...values, password };
    mutation.mutate(input, { onSuccess: () => navigate("/users") });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
      <Card>
        <div className="grid max-w-3xl gap-4 sm:grid-cols-2">
          <Field label="Ім'я та прізвище" htmlFor="full_name" required error={errors.full_name?.message}>
            <TextInput id="full_name" autoComplete="off" invalid={Boolean(errors.full_name)} {...register("full_name")} />
          </Field>
          <Field label="Email для входу" htmlFor="email" required error={errors.email?.message}>
            <TextInput id="email" type="email" autoComplete="off" invalid={Boolean(errors.email)} {...register("email")} />
          </Field>
          <Field
            label={user ? "Новий пароль" : "Пароль"}
            htmlFor="password"
            required={!user}
            error={errors.password?.message}
            hint={user ? "Залиште порожнім, щоб не змінювати" : `Щонайменше ${MIN_PASSWORD_LENGTH} символів`}
          >
            <TextInput id="password" type="password" autoComplete="new-password" invalid={Boolean(errors.password)} {...register("password")} />
          </Field>
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-ink-700">Роль</span>
            {user && isSelf ? (
              <p className="flex h-10 items-center text-sm text-ink-500">{roleLabels[user.role]} · власну роль змінити не можна</p>
            ) : (
              <Controller
                control={control}
                name="role"
                render={({ field }) => <SegmentedControl label="Роль" options={roleOptions} value={field.value} onChange={field.onChange} />}
              />
            )}
          </div>
        </div>
        {user && !isSelf && (
          <Checkbox className="mt-4" label="Доступ увімкнено" hint="Вимкнений працівник не зможе увійти, історія його операцій зберігається" {...register("is_active")} />
        )}
      </Card>
      <MutationError error={mutation.error} />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" loading={mutation.isPending}>
          {user ? "Зберегти" : "Додати працівника"}
        </Button>
        <Button variant="ghost" onClick={() => navigate("/users")}>
          Скасувати
        </Button>
      </div>
    </form>
  );
}
