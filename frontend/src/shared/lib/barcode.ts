const BARCODE_PATTERN = /^\d{8,14}$/;

export const BARCODE_FORMAT_MESSAGE = "Штрихкод має містити 8-14 цифр";

export function isBarcode(code: string): boolean {
  return BARCODE_PATTERN.test(code);
}
