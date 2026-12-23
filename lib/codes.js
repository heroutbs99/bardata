import JsBarcode from "jsbarcode";
import QRCode from "qrcode";

export const barcodeFormats = [
  { value: "CODE128", label: "Code 128", examples: ["SKU-1001", "SKU-1002", "SKU-1003", "SHELF-0042", "SHELF-0043", "SHELF-0044", "BIN-17", "BIN-18", "BIN-19", "PART-204", "PART-205", "PART-206"] },
  { value: "EAN13", label: "EAN-13, retail", examples: ["5901234123457", "4006381333931", "9780201379624", "1234567890128"], digits: 12, name: "EAN-13" },
  { value: "UPC", label: "UPC-A, retail", examples: ["036000291452", "042100005264", "012345678905", "725272730706"], digits: 11, name: "UPC-A" },
  { value: "CODE39", label: "Code 39", examples: ["ABC-123", "PART-204", "BIN-305", "BOX-406"] },
  { value: "ITF14", label: "ITF-14, cartons", examples: ["10012345678902", "10012345678919", "10012345678926", "10012345678933"], digits: 13, name: "ITF-14" },
  { value: "MSI", label: "MSI", examples: ["1234567890", "2345678901", "3456789012", "4567890123"] },
];

export const qrKinds = [
  { value: "text", label: "Link or text", examples: Array.from({ length: 12 }, (_, i) => `bardata.app/item/${101 + i}`), example: "https://www.bardata.app" },
  { value: "wifi", label: "Wi-Fi login", examples: [], example: "Guest Wi-Fi", singleOnly: true },
  { value: "email", label: "Email", examples: ["orders@example.com", "help@example.com", "returns@example.com", "hello@example.com"], example: "hello@example.com" },
  { value: "phone", label: "Phone number", examples: ["+1 519 555 0101", "+1 519 555 0102", "+1 519 555 0103", "+1 519 555 0104"], example: "+1 519 555 0123" },
];

const shown = (character) => (character === "\t" ? "A tab" : `“${character}”`);
const bad = (why, short) => ({ why, short });

// The last digit of a retail or carton number is worked out from the others.
function checkDigit(digits) {
  const sum = [...digits].reverse().reduce((total, digit, i) => total + Number(digit) * (i % 2 ? 1 : 3), 0);
  return (10 - (sum % 10)) % 10;
}

// Returns why a value can't be a barcode of this type, in words, or null.
export function barcodeProblem(value, format) {
  if (format === "CODE128") {
    const odd = [...value].find((character) => character < " " || character > "~");
    if (odd === "\t") return bad("This line has a tab in it. Paste one column at a time.", "Has a tab in it");
    return odd ? bad(`${shown(odd)} can’t go in a barcode. Try a QR code.`, "Needs a QR code") : null;
  }
  if (format === "CODE39") {
    const odd = [...value.toUpperCase()].find((character) => !/[0-9A-Z\-. $/+%]/.test(character));
    return odd ? bad(`${shown(odd)} can’t go in Code 39. Try Code 128.`, "Needs Code 128") : null;
  }
  if (format === "MSI") return /^\d+$/.test(value) ? null : bad("MSI barcodes can only hold digits.", "Digits only");

  const { digits, name } = barcodeFormats.find((item) => item.value === format);
  if (!/^\d+$/.test(value) || (value.length !== digits && value.length !== digits + 1)) {
    return bad(`${name} needs ${digits} or ${digits + 1} digits.`, `Needs ${digits + 1} digits`);
  }
  const expected = checkDigit(value.slice(0, digits));
  return value.length === digits + 1 && Number(value[digits]) !== expected
    ? bad(`Check this number. The last digit should be ${expected}.`, `Should end in ${expected}`)
    : null;
}

export function qrProblem(value, kind) {
  if (kind === "email" && !/^(mailto:)?[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(value)) return bad("This isn’t a full email address.", "Not an email");
  if (kind === "phone" && !/^(tel:)?\+?[\d\s().-]{3,}$/i.test(value)) return bad("This isn’t a phone number.", "Not a number");
  return null;
}

// What a phone receives when it scans the code.
export function qrContent(value, kind) {
  if (kind === "email") return /^mailto:/i.test(value) ? value : `mailto:${value}`;
  if (kind === "phone") return `tel:${value.replace(/^tel:/i, "").replace(/[^\d+]/g, "")}`;
  return value;
}

export function wifiContent({ name, password }) {
  const safe = (text) => text.replace(/([\\;,":])/g, "\\$1");
  return password ? `WIFI:T:WPA;S:${safe(name)};P:${safe(password)};;` : `WIFI:T:nopass;S:${safe(name)};;`;
}

const cache = new Map();
function remember(key, make) {
  if (!cache.has(key)) {
    if (cache.size > 5000) cache.clear();
    cache.set(key, make());
  }
  return cache.get(key);
}

// The drawing as one path: `n` is how many bars or squares wide it is.
function barcodeShape(value, format) {
  const target = {};
  JsBarcode(target, value, { format, flat: true });
  const data = target.encodings.map((part) => part.data).join("");
  let d = "";
  for (const run of data.matchAll(/1+/g)) d += `M${run.index} 0h${run[0].length}v10h-${run[0].length}z`;
  return { d, n: data.length, text: target.encodings.map((part) => part.text).join("") };
}

function qrShape(content) {
  const { modules } = QRCode.create(content, { errorCorrectionLevel: "M" });
  let d = "";
  for (let y = 0; y < modules.size; y++) {
    for (let x = 0; x < modules.size; x++) {
      if (!modules.data[y * modules.size + x]) continue;
      let run = 1;
      while (x + run < modules.size && modules.data[y * modules.size + x + run]) run++;
      d += `M${x} ${y}h${run}v1h-${run}z`;
      x += run;
    }
  }
  return { d, n: modules.size };
}

// One value, checked and ready to draw. `problem` is set when it can't be.
export function readCode(value, { isQr, format, qrKind, content }) {
  return remember(JSON.stringify([value, isQr, isQr ? qrKind : format, content]), () => {
    const problem = isQr ? qrProblem(value, qrKind) : barcodeProblem(value, format);
    if (problem) return { value, label: value, problem };
    try {
      if (!isQr) {
        const shape = barcodeShape(value, format);
        return { value, content: value, label: shape.text, shape };
      }
      const full = content ?? qrContent(value, qrKind);
      return { value, content: full, label: value, shape: qrShape(full) };
    } catch {
      return { value, label: value, problem: bad(isQr ? "This is too long for a QR code." : "This can’t be made into a barcode.", isQr ? "Too long" : "Can’t be a barcode") };
    }
  });
}
