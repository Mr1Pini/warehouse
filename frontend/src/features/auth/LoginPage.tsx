import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { getErrorMessage } from "../../shared/api/http";
import { roleLabels } from "../../shared/domain";
import type { Role } from "../../shared/domain";
import { Alert, Button, Field, Icon, Logo, TextInput } from "../../shared/ui";

import { useAuth } from "./useAuth";

const loginSchema = z.object({
  email: z.string().trim().min(1, "Вкажіть email").email("Некоректний email"),
  password: z.string().min(1, "Вкажіть пароль"),
});

type LoginValues = z.infer<typeof loginSchema>;

const demoAccounts: { role: Role; email: string; password: string }[] = [
  { role: "ADMIN", email: "admin@tigertea.ua", password: "Admin123!" },
  { role: "MANAGER", email: "manager@tigertea.ua", password: "Manager123!" },
  { role: "BARISTA", email: "barista@tigertea.ua", password: "Barista123!" },
];

const features = [
  "Кожен проданий напій сам списує інгредієнти за техкартою",
  "Система сама підказує, що й у кого дозамовити",
  "Партії з термінами придатності, етикетки зі штрихкодом і звіти PDF/Excel",
];

export function LoginPage() {
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema), mode: "onTouched" });

  const redirectTo = (location.state as { from?: string } | null)?.from ?? "/";

  if (isAuthenticated) {
    return <Navigate to={redirectTo} replace />;
  }

  const onSubmit = handleSubmit(async (values) => {
    setSubmitError(null);
    try {
      await login(values);
      navigate(redirectTo, { replace: true });
    } catch (error) {
      setSubmitError(getErrorMessage(error));
    }
  });

  return (
    <div className="grid min-h-screen bg-surface lg:grid-cols-[1.1fr_1fr]">
      <section className="relative flex min-h-64 flex-col justify-between gap-8 overflow-hidden p-5 sm:p-8 lg:p-10">
        <div aria-hidden="true" className="bg-tiger-stripes absolute inset-0 motion-safe:animate-pour" />
        <div className="glass relative w-fit rounded-full py-2 pl-2 pr-5">
          <Logo />
        </div>
        <div className="glass relative max-w-lg rounded-cup p-6 sm:p-8">
          <h1 className="font-display text-2xl leading-tight tracking-tight text-ink-900 sm:text-4xl">
            Від тапіоки до стаканчика - усе на обліку
          </h1>
          <ul className="mt-6 hidden flex-col gap-3 sm:flex">
            {features.map((feature) => (
              <li key={feature} className="flex gap-3 text-sm text-ink-700">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-tapioca text-tiger-light">
                  <Icon name="check" size={14} />
                </span>
                {feature}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <main className="flex flex-col items-center justify-center gap-10 px-6 py-12">
        <div className="flex w-full max-w-sm flex-col gap-8">
          <div>
            <h2 className="font-display text-2xl tracking-tight text-ink-900">Вхід у систему</h2>
            <p className="mt-2 text-sm text-ink-500">Облікові записи видає адміністратор закладу</p>
          </div>

          <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
            <Field label="Email" htmlFor="email" error={errors.email?.message}>
              <TextInput id="email" type="email" autoComplete="username" invalid={Boolean(errors.email)} {...register("email")} />
            </Field>
            <Field label="Пароль" htmlFor="password" error={errors.password?.message}>
              <TextInput
                id="password"
                type="password"
                autoComplete="current-password"
                invalid={Boolean(errors.password)}
                {...register("password")}
              />
            </Field>
            {submitError && <Alert tone="danger">{submitError}</Alert>}
            <Button type="submit" loading={isSubmitting} fullWidth>
              Увійти
            </Button>
          </form>

          <section aria-labelledby="demo-title" className="flex flex-col gap-3 rounded-cup bg-ink-100 p-4">
            <h3 id="demo-title" className="text-sm font-medium text-ink-700">
              Демо-доступ: підставити дані для ролі
            </h3>
            <div className="flex flex-wrap gap-2">
              {demoAccounts.map((account) => (
                <Button
                  key={account.role}
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setValue("email", account.email, { shouldValidate: true });
                    setValue("password", account.password, { shouldValidate: true });
                  }}
                >
                  {roleLabels[account.role]}
                </Button>
              ))}
            </div>
          </section>
        </div>
        <p className="text-xs text-ink-500">Команда 29, ОІ-45, НУ «Львівська політехніка»</p>
      </main>
    </div>
  );
}
