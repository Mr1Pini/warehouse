import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useNavigate } from "react-router-dom";
import { queryKeys } from "../../shared/api/queryKeys";
import { useRefreshingMutation } from "../../shared/api/useRefreshingMutation";
import type { Supplier } from "../../shared/domain";
import { requiredText } from "../../shared/lib/formFields";
import { Button, Card, Field, MutationError, TextArea, TextInput } from "../../shared/ui";
import { createSupplier, updateSupplier } from "./api";
import type { SupplierInput } from "./api";

const MAX_CONTACT_LENGTH = 500;
const CONTACT_ROWS = 4;

const supplierSchema = z.object({
  name: requiredText("Вкажіть назву"),
  contact_info: z.string().trim().max(MAX_CONTACT_LENGTH, "Контакти задовгі"),
});

export interface SupplierFormProps {
  supplier?: Supplier;
}

export function SupplierForm({ supplier }: SupplierFormProps) {
  const navigate = useNavigate();
  const mutation = useRefreshingMutation(
    (input: SupplierInput) => (supplier ? updateSupplier(supplier.id, input) : createSupplier(input)),
    [queryKeys.suppliers, queryKeys.products],
  );
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(supplierSchema),
    defaultValues: { name: supplier?.name ?? "", contact_info: supplier?.contact_info ?? "" },
    mode: "onTouched",
  });

  const onSubmit = handleSubmit((values) => {
    mutation.mutate(
      { name: values.name, contact_info: values.contact_info || null },
      { onSuccess: (saved) => navigate(`/suppliers/${saved.id}`) },
    );
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
      <Card>
        <div className="flex max-w-xl flex-col gap-4">
          <Field label="Назва" htmlFor="name" required error={errors.name?.message}>
            <TextInput id="name" invalid={Boolean(errors.name)} {...register("name")} />
          </Field>
          <Field label="Контакти" htmlFor="contact_info" error={errors.contact_info?.message} hint="Телефон, email, менеджер, умови доставки">
            <TextArea id="contact_info" rows={CONTACT_ROWS} invalid={Boolean(errors.contact_info)} {...register("contact_info")} />
          </Field>
        </div>
      </Card>
      <MutationError error={mutation.error} />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" loading={mutation.isPending}>
          {supplier ? "Зберегти зміни" : "Додати постачальника"}
        </Button>
        <Button variant="ghost" onClick={() => navigate(-1)}>
          Скасувати
        </Button>
      </div>
    </form>
  );
}
