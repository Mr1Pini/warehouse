const EAN13_PATTERN = /^\d{13}$/;
const DATA_DIGITS = 12;
const DATA_DIGITS_PATTERN = new RegExp(`^\\d{${DATA_DIGITS}}$`);

const LEFT_ODD = ["0001101", "0011001", "0010011", "0111101", "0100011", "0110001", "0101111", "0111011", "0110111", "0001011"];
const LEFT_EVEN = ["0100111", "0110011", "0011011", "0100001", "0011101", "0111001", "0000101", "0010001", "0001001", "0010111"];
const RIGHT = ["1110010", "1100110", "1101100", "1000010", "1011100", "1001110", "1010000", "1000100", "1001000", "1110100"];
const FIRST_DIGIT_PARITY = ["OOOOOO", "OOEOEE", "OOEEOE", "OOEEEO", "OEOOEE", "OEEOOE", "OEEEOO", "OEOEOE", "OEOEEO", "OEEOEO"];

const START_GUARD = "101";
const CENTER_GUARD = "01010";
const END_GUARD = "101";

export function ean13CheckDigit(dataDigits: string): number {
  if (!DATA_DIGITS_PATTERN.test(dataDigits)) {
    throw new Error("Для EAN-13 потрібно 12 цифр");
  }
  const sum = dataDigits
    .split("")
    .reduce((total, digit, index) => total + Number(digit) * (index % 2 === 0 ? 1 : 3), 0);
  return (10 - (sum % 10)) % 10;
}

export function withCheckDigit(dataDigits: string): string {
  return `${dataDigits}${ean13CheckDigit(dataDigits)}`;
}

export function isValidEan13(code: string): boolean {
  return EAN13_PATTERN.test(code) && ean13CheckDigit(code.slice(0, DATA_DIGITS)) === Number(code[DATA_DIGITS]);
}

export function ean13Modules(code: string): string {
  if (!isValidEan13(code)) {
    throw new Error(`Некоректний EAN-13: ${code}`);
  }
  const digits = code.split("").map(Number);
  const parity = FIRST_DIGIT_PARITY[digits[0]];
  const left = digits
    .slice(1, 7)
    .map((digit, index) => (parity[index] === "O" ? LEFT_ODD[digit] : LEFT_EVEN[digit]))
    .join("");
  const right = digits
    .slice(7)
    .map((digit) => RIGHT[digit])
    .join("");
  return `${START_GUARD}${left}${CENTER_GUARD}${right}${END_GUARD}`;
}

export interface Ean13SvgOptions {
  moduleWidth?: number;
  barHeight?: number;
  quietZone?: number;
}

export function ean13Svg(code: string, options: Ean13SvgOptions = {}): string {
  const { moduleWidth = 2, barHeight = 60, quietZone = 11 } = options;
  const modules = ean13Modules(code);
  const width = (modules.length + quietZone * 2) * moduleWidth;
  const bars = [...modules]
    .map((bit, index) => (bit === "1" ? `<rect x="${(index + quietZone) * moduleWidth}" y="0" width="${moduleWidth}" height="${barHeight}"/>` : ""))
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${barHeight}" width="${width}" height="${barHeight}" shape-rendering="crispEdges" fill="currentColor" role="img" aria-label="${code}">${bars}</svg>`;
}
