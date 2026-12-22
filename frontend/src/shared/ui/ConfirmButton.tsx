import { memo, useState } from "react";
import { Button } from "./Button";
import type { ButtonProps } from "./Button";

export interface ConfirmButtonProps extends Omit<ButtonProps, "onClick"> {
  confirmLabel: string;
  onConfirm: () => void;
}

export const ConfirmButton = memo(function ConfirmButton({ confirmLabel, onConfirm, children, ...rest }: ConfirmButtonProps) {
  const [isConfirming, setIsConfirming] = useState(false);

  if (!isConfirming) {
    return (
      <Button {...rest} onClick={() => setIsConfirming(true)}>
        {children}
      </Button>
    );
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <Button
        {...rest}
        variant="danger"
        onClick={() => {
          setIsConfirming(false);
          onConfirm();
        }}
      >
        {confirmLabel}
      </Button>
      <Button variant="ghost" size={rest.size} onClick={() => setIsConfirming(false)}>
        Скасувати
      </Button>
    </span>
  );
});
