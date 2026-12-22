import { memo, useState } from "react";
import { getErrorMessage } from "../../shared/api/http";
import type { Product } from "../../shared/domain";
import { Alert, Button } from "../../shared/ui";
import { BarcodeScanner } from "../scanner";
import { fetchProductByBarcode } from "./api";

export interface ScanToAddProps {
  onProduct: (product: Product) => void;
  label?: string;
}

export const ScanToAdd = memo(function ScanToAdd({ onProduct, label = "Сканувати штрихкод" }: ScanToAddProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  const handleCode = async (code: string) => {
    setIsOpen(false);
    try {
      const product = await fetchProductByBarcode(code);
      onProduct(product);
      setMessage({ tone: "success", text: `Знайдено: ${product.name}` });
    } catch (error) {
      setMessage({ tone: "danger", text: `${code}: ${getErrorMessage(error)}` });
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {!isOpen && (
        <Button
          variant="secondary"
          icon="scan"
          className="w-fit"
          onClick={() => {
            setMessage(null);
            setIsOpen(true);
          }}
        >
          {label}
        </Button>
      )}
      {isOpen && <BarcodeScanner onDetected={(code) => void handleCode(code)} onClose={() => setIsOpen(false)} />}
      {message && <Alert tone={message.tone}>{message.text}</Alert>}
    </div>
  );
});
