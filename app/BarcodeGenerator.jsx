"use client";

/* QR previews intentionally use raw data-URL images to preserve crisp pixels. */
/* eslint-disable @next/next/no-img-element */

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Palette } from "lucide-react";
import GeneratorWorkspace from "./GeneratorWorkspace";

import QRCode from "qrcode";
import JsBarcode from "jsbarcode";

const barcodeFormats = [
  { label: "CODE128 — general text/SKU", value: "CODE128" },
  { label: "EAN-13 — retail product code", value: "EAN13" },
  { label: "UPC-A — North America retail", value: "UPC" },
  { label: "CODE39 — inventory/industrial", value: "CODE39" },
  { label: "ITF-14 — shipping cartons", value: "ITF14" },
  { label: "MSI — warehouse/inventory", value: "MSI" },
];

const qrPresets = [
  { label: "Website URL", value: "https://example.com" },
  { label: "Plain text", value: "Hello from BarData" },
  { label: "Email", value: "mailto:hello@example.com" },
  { label: "Phone", value: "tel:+15195550123" },
  { label: "Wi-Fi", value: "WIFI:T:WPA;S:NetworkName;P:Password123;;" },
];

const qrExampleValue = "https://tcfella.com";

const bulkQrExamples = [
  "https://tcfella.com/1",
  "https://tcfella.com/2",
  "https://tcfella.com/3",
  "https://tcfella.com/4",
  "https://tcfella.com/5",
  "https://tcfella.com/6",
];

const barcodeExamples = {
  CODE128: ["SKU-1001", "SKU-1002", "SKU-1003", "SKU-1004", "SKU-1005", "SKU-1006"],
  EAN13: ["590123412345", "400638133393", "123456789012", "978020137962"],
  UPC: ["03600029145", "04210000526", "01234567890", "72527273070"],
  CODE39: ["ABC-123", "PART-204", "BIN-305", "BOX-406"],
  ITF14: ["10012345678902", "10012345678919", "10012345678926", "10012345678933"],
  MSI: ["1234567890", "2345678901", "3456789012", "4567890123"],
};

const defaultSizes = {
  qr: 320,
  barcode: 220,
  bulk: 220,
};

function downloadBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.download = fileName;
  link.href = url;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  link.remove();

  // Keep the Blob URL alive long enough for Safari and mobile browsers to
  // finish reading it after the click handler returns.
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function downloadText(text, fileName, mime = "text/plain;charset=utf-8") {
  downloadBlob(new Blob([text], { type: mime }), fileName);
}

// toBlob returns null when a canvas is too large, so a failed export shows an
// error instead of saving a broken file.
function canvasToPngBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("The browser could not create this image."));
    }, "image/png");
  });
}

function downloadSvgFile(svgText, fileName) {
  const parsed = new DOMParser().parseFromString(svgText, "image/svg+xml");
  const parserError = parsed.querySelector("parsererror");
  const root = parsed.documentElement;

  if (
    parserError ||
    root.localName !== "svg" ||
    root.namespaceURI !== "http://www.w3.org/2000/svg"
  ) {
    throw new Error("Generated SVG is not a valid SVG document.");
  }

  const serialized = new XMLSerializer().serializeToString(root);
  downloadText(
    `<?xml version="1.0" encoding="UTF-8"?>\n${serialized}`,
    fileName,
    "image/svg+xml;charset=utf-8"
  );
}

function safeFileName(value) {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "generated-code"
  );
}

function getBulkItems(text) {
  return text
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function escapeXml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function drawRoundedRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawBrandHeader(ctx, width, title = "BarData") {
  const logoX = 44;
  const logoY = 32;

  ctx.fillStyle = "#0f172a";
  ctx.fillRect(logoX, logoY, 5, 36);
  ctx.fillRect(logoX + 10, logoY, 3, 36);
  ctx.fillRect(logoX + 18, logoY, 8, 36);
  ctx.fillRect(logoX + 32, logoY, 4, 36);
  ctx.fillStyle = "#ffc200";
  ctx.fillRect(logoX + 44, logoY, 8, 36);

  ctx.fillStyle = "#0f172a";
  ctx.font = "900 34px Arial, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(title, logoX + 74, logoY + 28);

  ctx.fillStyle = "#64748b";
  ctx.font = "600 15px Arial, sans-serif";
  ctx.fillText("QR Code & Barcode Generator", logoX + 74, logoY + 52);

  ctx.fillStyle = "#64748b";
  ctx.font = "700 13px Arial, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText("GENERATED EXPORT", width - 44, logoY + 28);

  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(36, 104);
  ctx.lineTo(width - 36, 104);
  ctx.stroke();
}

function drawBrandFooter(ctx, width, height) {
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(36, height - 58);
  ctx.lineTo(width - 36, height - 58);
  ctx.stroke();

  ctx.fillStyle = "#94a3b8";
  ctx.font = "600 13px Arial, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("Generated with BarData", 44, height - 24);

  ctx.fillStyle = "#ffc200";
  ctx.font = "700 13px Arial, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText("by tcfella.com", width - 44, height - 24);
}

// Unlike `Number(value) || fallback`, this keeps a deliberate 0.
function numberOr(value, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function createBarcodeCanvas(value, options) {
  const canvas = document.createElement("canvas");

  const sizeValue = Number(options.size) || 320;
  const marginValue = numberOr(options.margin, 2);
  const exportScale = options.exportScale || 1;

  const barcodeWidth = Math.max(1.6, (sizeValue / 320) * 2.8) * exportScale;
  const barcodeHeight = Math.max(90, sizeValue * 0.58) * exportScale;
  const barcodeFontSize = Math.max(14, sizeValue * 0.07) * exportScale;
  const barcodeMargin = marginValue * 18 * exportScale;

  JsBarcode(canvas, value, {
    format: options.format,
    lineColor: options.foreground,
    background: "#ffffff",
    width: barcodeWidth,
    height: barcodeHeight,
    displayValue: options.showValue,
    fontSize: barcodeFontSize,
    margin: barcodeMargin,
  });

  return canvas;
}

async function createQrCanvas(value, options) {
  const canvas = document.createElement("canvas");

  const sizeValue = Number(options.size) || 360;
  const marginValue = numberOr(options.margin, 2);
  const exportScale = options.exportScale || 1;

  await QRCode.toCanvas(canvas, value, {
    width: Math.max(220, sizeValue) * exportScale,
    margin: marginValue,
    color: {
      dark: options.foreground,
      light: "#ffffff",
    },
    errorCorrectionLevel: "H",
  });

  return canvas;
}

function drawCard(ctx, x, y, width, height) {
  ctx.fillStyle = "#ffffff";
  drawRoundedRect(ctx, x, y, width, height, 28);
  ctx.fill();
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 2;
  ctx.stroke();
}

async function createSingleExportCanvas({ mode, value, barcodeFormat, foreground, background, size, margin }) {
  const contentCanvas =
    mode === "qr"
      ? await createQrCanvas(value, { foreground, background, size, margin })
      : createBarcodeCanvas(value, {
          format: barcodeFormat,
          foreground,
          background,
          size,
          margin,
          showValue: true,
          exportScale: 2,
        });

  const width = Math.max(900, contentCanvas.width + 180);
  const cardWidth = width - 120;
  const cardHeight = contentCanvas.height + 120;
  const height = 124 + cardHeight + 82;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  drawBrandHeader(ctx, width);

  const cardX = 60;
  const cardY = 124;
  drawCard(ctx, cardX, cardY, cardWidth, cardHeight);

  const contentX = cardX + (cardWidth - contentCanvas.width) / 2;
  const contentY = cardY + (cardHeight - contentCanvas.height) / 2;
  ctx.drawImage(contentCanvas, contentX, contentY);

  drawBrandFooter(ctx, width, height);
  return canvas;
}

function makeSvgBrandHeader(width) {
  return `
    <rect width="${width}" height="124" fill="#ffffff"/>
    <rect x="44" y="32" width="5" height="36" fill="#0f172a"/>
    <rect x="54" y="32" width="3" height="36" fill="#0f172a"/>
    <rect x="62" y="32" width="8" height="36" fill="#0f172a"/>
    <rect x="76" y="32" width="4" height="36" fill="#0f172a"/>
    <rect x="88" y="32" width="8" height="36" fill="#ffc200"/>
    <text x="118" y="60" font-family="Arial, sans-serif" font-size="34" font-weight="900" fill="#0f172a">BarData</text>
    <text x="118" y="84" font-family="Arial, sans-serif" font-size="15" font-weight="600" fill="#64748b">QR Code &amp; Barcode Generator</text>
    <text x="${width - 44}" y="60" text-anchor="end" font-family="Arial, sans-serif" font-size="13" font-weight="700" fill="#64748b">GENERATED EXPORT</text>
    <line x1="36" y1="104" x2="${width - 36}" y2="104" stroke="#e2e8f0"/>
  `;
}

function makeSvgFooter(width, height) {
  return `
    <line x1="36" y1="${height - 58}" x2="${width - 36}" y2="${height - 58}" stroke="#e2e8f0"/>
    <text x="44" y="${height - 24}" text-anchor="start" font-family="Arial, sans-serif" font-size="13" font-weight="600" fill="#94a3b8">Generated with BarData</text>
    <text x="${width - 44}" y="${height - 24}" text-anchor="end" font-family="Arial, sans-serif" font-size="13" font-weight="700" fill="#ffc200">by tcfella.com</text>
  `;
}

function makeBarcodeSvg(value, options) {
  // Attach to DOM so JsBarcode can fully initialise (detached elements may not render)
  const container = document.createElement("div");
  container.style.cssText =
    "position:fixed;left:-99999px;top:-99999px;width:0;height:0;overflow:hidden;";
  document.body.appendChild(container);
  const tempSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  container.appendChild(tempSvg);

  JsBarcode(tempSvg, value, {
    format: options.format,
    lineColor: options.foreground,
    background: "#ffffff",
    width: 2.2,
    height: Math.max(120, Number(options.size) * 0.42),
    displayValue: options.showValue,
    fontSize: 18,
    margin: Number(options.margin) * 10,
  });

  // JsBarcode writes dimensions with CSS units (for example, "307px").
  // Number("307px") is NaN, which breaks positioning in composed SVG sheets.
  const parsedWidth = Number.parseFloat(tempSvg.getAttribute("width") || "");
  const parsedHeight = Number.parseFloat(tempSvg.getAttribute("height") || "");
  const w = Number.isFinite(parsedWidth) && parsedWidth > 0 ? parsedWidth : 420;
  const h = Number.isFinite(parsedHeight) && parsedHeight > 0 ? parsedHeight : 180;

  // XMLSerializer gives properly-namespaced output; strip outer <svg> wrapper
  const full = new XMLSerializer().serializeToString(tempSvg);
  const inner = full
    .replace(/^<svg[^>]*>/, "")
    .replace(/<\/svg>\s*$/, "");

  document.body.removeChild(container);
  return { width: w, height: h, inner };
}

const sheetLayout = { gap: 28, padding: 48, headerHeight: 124, footerHeight: 76 };

function getSheetWidth(cellWidth, columns) {
  const { gap, padding } = sheetLayout;
  return padding * 2 + columns * cellWidth + (columns - 1) * gap;
}

function getSheetHeight(cellHeight, rows) {
  const { gap, padding, headerHeight, footerHeight } = sheetLayout;
  return headerHeight + padding + rows * cellHeight + (rows - 1) * gap + footerHeight;
}

function getRowsThatFit(cellHeight, maxHeight) {
  const { gap, padding, headerHeight, footerHeight } = sheetLayout;
  const available = maxHeight - headerHeight - padding - footerHeight;
  return Math.max(1, Math.floor((available + gap) / (cellHeight + gap)));
}

// Every cell is sized for the largest barcode, so a long value can never run
// into its neighbour.
function measureBarcodeCell({ bulkItems, barcodeFormat, foreground, size, margin, showBulkValue }) {
  let cellWidth = 620;
  let cellHeight = 280;

  new Set(bulkItems).forEach((item) => {
    const barcode = createBarcodeCanvas(item, {
      format: barcodeFormat,
      foreground,
      size,
      margin,
      showValue: showBulkValue,
      exportScale: 1.8,
    });
    cellWidth = Math.max(cellWidth, barcode.width + 130);
    cellHeight = Math.max(cellHeight, barcode.height + 130);
    barcode.width = 0;
  });

  return { cellWidth, cellHeight };
}

function measureQrCell({ size, showValue }) {
  const cellWidth = Math.max(360, Math.max(280, Number(size) * 1.4) + 120);
  return { cellWidth, cellHeight: cellWidth + (showValue ? 36 : 0) };
}

// Browsers cap canvas dimensions and memory, and the limits vary by device.
const canvasLimits = [
  { side: 32767, area: 64_000_000 },
  { side: 16384, area: 32_000_000 },
  { side: 8192, area: 16_000_000 },
];

function canCreateCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  try {
    const ctx = canvas.getContext("2d");
    ctx.fillRect(width - 1, height - 1, 1, 1);
    return ctx.getImageData(width - 1, height - 1, 1, 1).data[3] === 255;
  } catch {
    return false;
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

function getRowsPerPng({ cellWidth, cellHeight }, columns, totalRows) {
  const width = getSheetWidth(cellWidth, columns);
  const smallest = canvasLimits[canvasLimits.length - 1];
  let rows = 1;

  for (const limit of canvasLimits) {
    const maxHeight = Math.min(limit.side, limit.area / width);
    rows = Math.min(totalRows, getRowsThatFit(cellHeight, maxHeight));
    const height = getSheetHeight(cellHeight, rows);

    if (width <= limit.side && (width * height <= smallest.area || canCreateCanvas(width, height))) {
      return rows;
    }
  }

  return rows;
}

function createBulkExportCanvas({
  bulkItems,
  barcodeFormat,
  foreground,
  size,
  margin,
  columns,
  showBulkValue,
  cell,
}) {
  const exportColumns = Math.max(1, Number(columns));
  const exportScale = 1.8;
  const { cellWidth, cellHeight } = cell;
  const { gap, padding, headerHeight } = sheetLayout;
  const rows = Math.max(1, Math.ceil(bulkItems.length / exportColumns));
  const width = getSheetWidth(cellWidth, exportColumns);
  const height = getSheetHeight(cellHeight, rows);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  drawBrandHeader(ctx, width);

  bulkItems.forEach((item, index) => {
    const col = index % exportColumns;
    const row = Math.floor(index / exportColumns);
    const x = padding + col * (cellWidth + gap);
    const y = headerHeight + padding + row * (cellHeight + gap);

    drawCard(ctx, x, y, cellWidth, cellHeight);

    const barcodeCanvas = createBarcodeCanvas(item, {
      format: barcodeFormat,
      foreground,
      background: "#ffffff",
      size,
      margin,
      showValue: showBulkValue,
      exportScale,
    });

    const bx = x + (cellWidth - barcodeCanvas.width) / 2;
    const by = y + (cellHeight - barcodeCanvas.height) / 2;
    ctx.drawImage(barcodeCanvas, bx, by);
  });

  drawBrandFooter(ctx, width, height);
  return canvas;
}

function QRCodePreview({ value, size, margin, foreground }) {
  const [dataUrl, setDataUrl] = useState("");

  useEffect(() => {
    if (!value) return;
    let cancelled = false;
    // Render at a generous resolution so the QR is always crisp.
    // The <img> tag below handles display sizing and always stays square.
    QRCode.toDataURL(value, {
      width: Math.max(320, Number(size) * 1.2),
      margin: Number(margin),
      color: { dark: foreground, light: "#ffffff" },
      errorCorrectionLevel: "H",
    })
      .then((url) => { if (!cancelled) setDataUrl(url); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [value, size, margin, foreground]);

  if (!dataUrl) return null;
  // <img> with h-auto always preserves 1:1 aspect ratio — canvas doesn't.
  return (
    <img
      src={dataUrl}
      alt={value}
      className="h-auto w-full max-w-full"
      style={{ imageRendering: "pixelated" }}
    />
  );
}

async function createQRBulkExportCanvas({ bulkItems, foreground, size, margin, columns, showValue, cell }) {
  const exportColumns = Math.max(1, Number(columns));
  const qrSize = Math.max(280, Number(size) * 1.4);
  const labelHeight = showValue ? 36 : 0;
  const qrCanvases = await Promise.all(
    bulkItems.map((item) => createQrCanvas(item, { foreground, size: qrSize, margin, exportScale: 1 }))
  );
  const { cellWidth: cellSize, cellHeight } = cell;
  const { gap, padding, headerHeight } = sheetLayout;
  const rows = Math.max(1, Math.ceil(bulkItems.length / exportColumns));
  const width = getSheetWidth(cellSize, exportColumns);
  const height = getSheetHeight(cellHeight, rows);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  drawBrandHeader(ctx, width);
  qrCanvases.forEach((qrCanvas, index) => {
    const col = index % exportColumns;
    const row = Math.floor(index / exportColumns);
    const x = padding + col * (cellSize + gap);
    const y = headerHeight + padding + row * (cellHeight + gap);
    drawCard(ctx, x, y, cellSize, cellHeight);
    const qx = x + (cellSize - qrCanvas.width) / 2;
    const qy = y + (cellSize - qrCanvas.height) / 2 - labelHeight / 2;
    ctx.drawImage(qrCanvas, qx, qy);
    if (showValue) {
      ctx.fillStyle = "#64748b";
      ctx.font = "600 18px Arial, sans-serif";
      ctx.textAlign = "center";
      const maxWidth = cellSize - 32;
      ctx.fillText(bulkItems[index], x + cellSize / 2, y + cellSize - 4, maxWidth);
    }
  });
  drawBrandFooter(ctx, width, height);
  return canvas;
}

function BarcodePreview({
  value,
  format,
  foreground,
  background,
  size,
  margin,
  showValue = true,
  onError,
}) {
  const svgRef = useRef(null);

  useEffect(() => {
    if (!svgRef.current || !value) return;

    try {
      svgRef.current.innerHTML = "";

      JsBarcode(svgRef.current, value, {
        format,
        lineColor: foreground,
        background,
        width: 2,
        height: Math.max(84, Number(size) * 0.32),
        displayValue: showValue,
        fontSize: 15,
        margin: Number(margin) * 8,
      });
    } catch (err) {
      if (onError) onError(value);
    }
  }, [value, format, foreground, background, size, margin, showValue, onError]);

  return <svg ref={svgRef} className="h-auto w-full max-w-full" />;
}

function normalizeHexColor(input) {
  const value = input.trim();

  if (/^#[0-9a-f]{6}$/i.test(value)) return value.toLowerCase();

  if (/^#[0-9a-f]{3}$/i.test(value)) {
    const [red, green, blue] = value.slice(1);
    return `#${red}${red}${green}${green}${blue}${blue}`.toLowerCase();
  }

  return null;
}

function hexToHsv(input) {
  const hex = normalizeHexColor(input) || "#000000";
  const red = Number.parseInt(hex.slice(1, 3), 16) / 255;
  const green = Number.parseInt(hex.slice(3, 5), 16) / 255;
  const blue = Number.parseInt(hex.slice(5, 7), 16) / 255;
  const maximum = Math.max(red, green, blue);
  const minimum = Math.min(red, green, blue);
  const delta = maximum - minimum;
  let hue = 0;

  if (delta !== 0) {
    if (maximum === red) hue = 60 * (((green - blue) / delta) % 6);
    else if (maximum === green) hue = 60 * ((blue - red) / delta + 2);
    else hue = 60 * ((red - green) / delta + 4);
  }

  return {
    h: hue < 0 ? hue + 360 : hue,
    s: maximum === 0 ? 0 : delta / maximum,
    v: maximum,
  };
}

function hsvToHex(hue, saturation, value) {
  const chroma = value * saturation;
  const section = ((hue % 360) + 360) % 360 / 60;
  const secondary = chroma * (1 - Math.abs((section % 2) - 1));
  const offset = value - chroma;
  let red = 0;
  let green = 0;
  let blue = 0;

  if (section < 1) [red, green] = [chroma, secondary];
  else if (section < 2) [red, green] = [secondary, chroma];
  else if (section < 3) [green, blue] = [chroma, secondary];
  else if (section < 4) [green, blue] = [secondary, chroma];
  else if (section < 5) [red, blue] = [secondary, chroma];
  else [red, blue] = [chroma, secondary];

  return `#${[red, green, blue]
    .map((channel) =>
      Math.round((channel + offset) * 255)
        .toString(16)
        .padStart(2, "0")
    )
    .join("")}`;
}

function ColorControl({ label, value, onChange }) {
  const [draft, setDraft] = useState(value.toUpperCase());
  const [isInvalid, setIsInvalid] = useState(false);
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);
  const [hue, setHue] = useState(() => hexToHsv(value).h);
  const hsv = hexToHsv(value);

  useEffect(() => {
    let cancelled = false;

    queueMicrotask(() => {
      if (cancelled) return;
      setDraft(value.toUpperCase());
      setIsInvalid(false);
      const nextHsv = hexToHsv(value);
      if (nextHsv.s > 0) setHue(nextHsv.h);
    });

    return () => {
      cancelled = true;
    };
  }, [value]);

  const applyColor = (nextColor) => {
    const normalized = normalizeHexColor(nextColor);
    if (!normalized) return false;

    setDraft(normalized.toUpperCase());
    setIsInvalid(false);
    const nextHsv = hexToHsv(normalized);
    if (nextHsv.s > 0) setHue(nextHsv.h);
    onChange(normalized);
    return true;
  };

  const handleHexChange = (event) => {
    const nextDraft = event.currentTarget.value;
    setDraft(nextDraft);
    setIsInvalid(false);

    // Keep the preview live as soon as the typed value is a complete color,
    // without sending incomplete/invalid values to the code generators.
    const normalized = normalizeHexColor(nextDraft);
    if (normalized) applyColor(normalized);
  };

  const commitHexValue = () => {
    if (!applyColor(draft)) {
      setDraft(value.toUpperCase());
      setIsInvalid(true);
    }
  };

  const updateSaturationAndValue = (event) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    const saturation = Math.min(
      1,
      Math.max(0, (event.clientX - bounds.left) / bounds.width)
    );
    const brightness = Math.min(
      1,
      Math.max(0, 1 - (event.clientY - bounds.top) / bounds.height)
    );
    applyColor(hsvToHex(hue, saturation, brightness));
  };

  const handlePalettePointerDown = (event) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    updateSaturationAndValue(event);
  };

  const handlePalettePointerMove = (event) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      updateSaturationAndValue(event);
    }
  };

  const handleHueChange = (event) => {
    const nextHue = Number(event.currentTarget.value);
    setHue(nextHue);
    applyColor(hsvToHex(nextHue, hsv.s, hsv.v));
  };

  return (
    <div>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setIsPaletteOpen((current) => !current)}
          aria-label={`Open ${label.toLowerCase()} color palette`}
          aria-expanded={isPaletteOpen}
          className="relative h-11 w-14 shrink-0 cursor-pointer overflow-hidden rounded-xl border border-[var(--app-border)] p-1 shadow-inner focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent)]"
          style={{ backgroundColor: value }}
        >
          <span className="absolute inset-0 bg-gradient-to-br from-white/20 to-black/10" />
          <Palette className="absolute bottom-1 right-1 size-3.5 rounded bg-white/85 p-0.5 text-slate-800 shadow-sm" />
        </button>
        <div className="relative min-w-0 flex-1">
          <input
            type="text"
            value={draft}
            aria-label={`${label} hex color`}
            aria-invalid={isInvalid}
            maxLength={7}
            spellCheck={false}
            onChange={handleHexChange}
            onBlur={commitHexValue}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                commitHexValue();
                event.currentTarget.blur();
              }
            }}
            className={`h-11 w-full rounded-2xl border bg-[var(--app-surface)] py-2.5 pl-4 pr-11 uppercase text-[var(--app-text)] outline-none focus:border-[var(--app-accent)] ${
              isInvalid ? "border-red-500" : "border-[var(--app-border)]"
            }`}
          />
          <button
            type="button"
            onClick={() => setIsPaletteOpen((current) => !current)}
            aria-label={`Open ${label.toLowerCase()} color palette`}
            aria-expanded={isPaletteOpen}
            title="Open color palette"
            className={`absolute right-1.5 top-1/2 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-xl transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent)] ${
              isPaletteOpen
                ? "bg-[var(--app-accent-soft)] text-[var(--app-text)]"
                : "text-[var(--app-muted)] hover:bg-[var(--app-surface-2)] hover:text-[var(--app-text)]"
            }`}
          >
            <Palette className="size-4" />
          </button>
        </div>
      </div>

      {isPaletteOpen && (
        <div className="mt-2 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] p-3 shadow-sm">
          <div
            role="group"
            aria-label={`${label} saturation and brightness`}
            className="relative h-28 w-full touch-none cursor-crosshair overflow-hidden rounded-xl"
            style={{
              background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent), hsl(${hue} 100% 50%)`,
            }}
            onPointerDown={handlePalettePointerDown}
            onPointerMove={handlePalettePointerMove}
          >
            <span
              className="pointer-events-none absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(15,23,42,0.65),0_1px_4px_rgba(15,23,42,0.45)]"
              style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%` }}
            />
          </div>
          <div className="mt-3 flex items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-muted)]">
              Hue
            </span>
            <input
              type="range"
              min="0"
              max="359"
              value={Math.round(hue)}
              aria-label={`${label} hue`}
              onInput={handleHueChange}
              onChange={handleHueChange}
              className="h-3 min-w-0 flex-1 cursor-pointer appearance-none rounded-full"
              style={{
                background:
                  "linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)",
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

export default function BarcodeQrGeneratorApp() {
  const [mode, setMode] = useState("bulk");
  const [bulkType, setBulkType] = useState("barcode");
  const [singleBarcodeValue, setSingleBarcodeValue] = useState("");
  const [singleQrValue, setSingleQrValue] = useState("");
  const value = mode === "qr" ? singleQrValue : singleBarcodeValue;
  const setValue = mode === "qr" ? setSingleQrValue : setSingleBarcodeValue;
  const [bulkBarcodeValues, setBulkBarcodeValues] = useState("");
  const [bulkQrValues, setBulkQrValues] = useState("");
  const bulkValues = bulkType === "qr" ? bulkQrValues : bulkBarcodeValues;
  const setBulkValues = bulkType === "qr" ? setBulkQrValues : setBulkBarcodeValues;
  const [barcodeFormat, setBarcodeFormat] = useState("CODE128");
  const [foreground, setForeground] = useState("#111827");
  const [background, setBackground] = useState("transparent");
  const [sizes, setSizes] = useState(defaultSizes);
  const [margin, setMargin] = useState(3);
  const [columns, setColumns] = useState(2);
  const [showBulkValue, setShowBulkValue] = useState(true);
  const [showQrValue, setShowQrValue] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [error, setError] = useState("");
  const [exportNotice, setExportNotice] = useState("");
  const [copied, setCopied] = useState(false);

  const barcodeRef = useRef(null);
  const previewRef = useRef(null);
  const bulkSheetRef = useRef(null);
  const previewContainerRef = useRef(null);

  const size = sizes[mode];
  const setSize = (nextSize) => {
    setSizes((currentSizes) => ({
      ...currentSizes,
      [mode]: nextSize,
    }));
  };

  // When preview background is "transparent" the actual barcode/QR still
  // needs a real colour — libraries don't support transparent fills.
  const codeBg = background === "transparent" ? "#ffffff" : background;

  const singleExampleValue =
    mode === "qr" ? qrExampleValue : barcodeExamples[barcodeFormat][0];
  const effectiveValue = value.trim() || singleExampleValue;
  const enteredBulkItems = useMemo(() => getBulkItems(bulkValues), [bulkValues]);
  const exampleBulkItems =
    bulkType === "qr" ? bulkQrExamples : barcodeExamples[barcodeFormat];
  const usingBulkExamples = enteredBulkItems.length === 0;
  const bulkItems = usingBulkExamples ? exampleBulkItems : enteredBulkItems;
  const bulkPlaceholder = exampleBulkItems.join("\n");
  const bulkErrors = useMemo(() => {
    if (mode !== "bulk") return [];
    return bulkItems.filter((item) => {
      try {
        if (bulkType === "qr") QRCode.create(item, { errorCorrectionLevel: "H" });
        else JsBarcode({}, item, { format: barcodeFormat });
        return false;
      } catch {
        return true;
      }
    });
  }, [mode, bulkItems, bulkType, barcodeFormat]);
  const fileBase = useMemo(
    () => safeFileName(`${mode}-${effectiveValue}`),
    [mode, effectiveValue]
  );

  useEffect(() => {
    let cancelled = false;
    const updateError = (message) => {
      queueMicrotask(() => {
        if (cancelled) return;
        setError(message);
        setExportNotice("");
      });
    };

    updateError("");

    if (mode === "bulk") {
      return () => {
        cancelled = true;
      };
    }

    if (mode === "qr") {
      QRCode.toDataURL(effectiveValue, {
        width: Number(size),
        margin: Number(margin),
        color: {
          dark: foreground,
          light: codeBg,
        },
        errorCorrectionLevel: "H",
      })
        .then((dataUrl) => {
          if (!cancelled) setQrDataUrl(dataUrl);
        })
        .catch(() => updateError("Could not generate this QR code."));
    }

    if (mode === "barcode" && barcodeRef.current) {
      try {
        barcodeRef.current.innerHTML = "";

        JsBarcode(barcodeRef.current, effectiveValue, {
          format: barcodeFormat,
          lineColor: foreground,
          background: codeBg,
          width: 2.2,
          height: Math.max(120, Number(size) * 0.45),
          displayValue: true,
          fontSize: 18,
          margin: Number(margin) * 10,
        });
      } catch (err) {
        updateError(
          barcodeFormat === "EAN13"
            ? "EAN-13 needs exactly 12 or 13 digits. Example: 5901234123457"
            : barcodeFormat === "UPC"
              ? "UPC-A needs exactly 11 or 12 digits. Example: 123456789012"
              : "This value is not valid for the selected barcode format. Try CODE128 for general text."
        );
      }
    }

    return () => {
      cancelled = true;
    };
  }, [mode, effectiveValue, barcodeFormat, foreground, codeBg, size, margin, bulkValues, bulkType]);

  const reset = () => {
    setForeground("#111827");
    setBackground("transparent");
    setSizes({ ...defaultSizes });
    setMargin(3);
    setColumns(2);
    setShowBulkValue(true);
    setShowQrValue(false);
    setError("");
  };

  const copyValue = async () => {
    try {
      await navigator.clipboard.writeText(
        mode === "bulk" ? bulkItems.join("\n") : effectiveValue
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      setError("Clipboard access is unavailable. Select your text to copy it manually.");
    }
  };

  const measureBulkCell = () =>
    bulkType === "qr"
      ? measureQrCell({ size, showValue: showQrValue })
      : measureBarcodeCell({ bulkItems, barcodeFormat, foreground, size, margin, showBulkValue });

  const createSheetCanvas = (items, cell) =>
    bulkType === "qr"
      ? createQRBulkExportCanvas({ bulkItems: items, foreground, size, margin, columns, showValue: showQrValue, cell })
      : createBulkExportCanvas({ bulkItems: items, barcodeFormat, foreground, size, margin, columns, showBulkValue, cell });

  const downloadPng = async () => {
    setExportNotice("");

    try {
      if (mode !== "bulk") {
        const canvas = await createSingleExportCanvas({ mode, value: effectiveValue, barcodeFormat, foreground, background: codeBg, size, margin });
        downloadBlob(await canvasToPngBlob(canvas), `${fileBase}-bardata.png`);
        return;
      }

      const sheetName = bulkType === "qr" ? "bardata-bulk-qr" : "bardata-bulk-barcodes";
      const sheetColumns = Math.max(1, Number(columns));
      const cell = measureBulkCell();
      const totalRows = Math.ceil(bulkItems.length / sheetColumns);
      const itemsPerSheet = getRowsPerPng(cell, sheetColumns, totalRows) * sheetColumns;

      if (bulkItems.length <= itemsPerSheet) {
        downloadBlob(await canvasToPngBlob(await createSheetCanvas(bulkItems, cell)), `${sheetName}.png`);
        return;
      }

      // Too large for one image, so save several full-size sheets in a ZIP.
      const { zipSync } = await import("fflate");
      const files = {};
      let sheetCount = 0;

      for (let offset = 0; offset < bulkItems.length; offset += itemsPerSheet) {
        const canvas = await createSheetCanvas(bulkItems.slice(offset, offset + itemsPerSheet), cell);
        const blob = await canvasToPngBlob(canvas);
        canvas.width = 0;
        sheetCount += 1;
        files[`${sheetName}-${String(sheetCount).padStart(2, "0")}.png`] = new Uint8Array(await blob.arrayBuffer());
      }

      // PNG data is already compressed, so store it as is.
      downloadBlob(new Blob([zipSync(files, { level: 0 })], { type: "application/zip" }), `${sheetName}.zip`);
      setExportNotice(`Large sheet saved as ${sheetCount} PNGs in a ZIP`);
    } catch (err) {
      console.error("PNG export failed:", err);
      setError("Could not export PNG. Try fewer values, or download a PDF or SVG instead.");
    }
  };

  const downloadSvg = async () => {
    try {
      if (mode === "qr") {
        const qrSvg = await QRCode.toString(effectiveValue, {
          type: "svg",
          margin: Number(margin),
          color: {
            dark: foreground,
            light: codeBg,
          },
          errorCorrectionLevel: "H",
        });

        const viewBoxMatch = qrSvg.match(/viewBox="([^"]+)"/);
        const qrViewBox = viewBoxMatch ? viewBoxMatch[1] : "0 0 33 33";
        const qrInner = qrSvg
          .replace(/<\?xml[^>]*\?>\s*/g, "")
          .replace(/<!DOCTYPE[^>]*>\s*/g, "")
          .replace(/<svg[^>]*>/, "")
          .replace(/<\/svg>/, "");

        const width = 900;
        const cardX = 120;
        const cardPad = 30;
        const qrArea = 600;
        const cardY = 144;
        const cardH = qrArea + cardPad * 2;
        const height = cardY + cardH + 76;

        const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="${width}" height="${height}" fill="#ffffff"/>
  ${makeSvgBrandHeader(width)}
  <rect x="${cardX}" y="${cardY}" width="660" height="${cardH}" rx="28" fill="#ffffff" stroke="#e2e8f0" stroke-width="2"/>
  <svg x="${cardX + cardPad}" y="${cardY + cardPad}" width="${qrArea}" height="${qrArea}" viewBox="${qrViewBox}" xmlns="http://www.w3.org/2000/svg">
    ${qrInner}
  </svg>
  ${makeSvgFooter(width, height)}
</svg>`;

        downloadSvgFile(svg, `${fileBase}-bardata.svg`);
        return;
      }

      if (mode === "barcode") {
        const barcode = makeBarcodeSvg(effectiveValue, {
          format: barcodeFormat,
          foreground,
          size,
          margin,
          showValue: true,
          exportScale: 2,
        });
        const width = Math.max(900, barcode.width + 180);
        const cardWidth = width - 120;
        const cardHeight = barcode.height + 120;
        const height = 124 + cardHeight + 82;
        const x = 60;
        const y = 124;
        const bx = x + (cardWidth - barcode.width) / 2;
        const by = y + (cardHeight - barcode.height) / 2;

        const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="${width}" height="${height}" fill="#ffffff"/>
  ${makeSvgBrandHeader(width)}
  <rect x="${x}" y="${y}" width="${cardWidth}" height="${cardHeight}" rx="28" fill="#ffffff" stroke="#e2e8f0" stroke-width="2"/>
  <svg x="${bx}" y="${by}" width="${barcode.width}" height="${barcode.height}" viewBox="0 0 ${barcode.width} ${barcode.height}" xmlns="http://www.w3.org/2000/svg">
    ${barcode.inner}
  </svg>
  ${makeSvgFooter(width, height)}
</svg>`;

        downloadSvgFile(svg, `${fileBase}-bardata.svg`);
        return;
      }

      const exportColumns = Math.max(1, Number(columns));
      const gap = 28;
      const padding = 48;
      const headerHeight = 124;
      const footerHeight = 76;
      const rows = Math.max(1, Math.ceil(bulkItems.length / exportColumns));

      if (bulkType === "qr") {
        const qrSvgStrings = await Promise.all(
          bulkItems.map((item) =>
            QRCode.toString(item, {
              type: "svg",
              margin: Number(margin),
              color: { dark: foreground, light: "#ffffff" },
              errorCorrectionLevel: "H",
            })
          )
        );
        const labelH = showQrValue ? 36 : 0;
        const cellSize = Math.max(280, Number(size) + 120);
        const cellHeight = cellSize + labelH;
        const width = padding * 2 + exportColumns * cellSize + (exportColumns - 1) * gap;
        const height = headerHeight + padding + rows * cellHeight + (rows - 1) * gap + footerHeight;
        const cells = qrSvgStrings
          .map((qrSvg, index) => {
            const viewBoxMatch = qrSvg.match(/viewBox="([^"]+)"/);
            const qrViewBox = viewBoxMatch ? viewBoxMatch[1] : "0 0 200 200";
            const qrInner = qrSvg.replace(/<\?xml[^>]*\?>\s*/g, "").replace(/<!DOCTYPE[^>]*>\s*/g, "").replace(/<svg[^>]*>/, "").replace(/<\/svg>/, "");
            const col = index % exportColumns;
            const row = Math.floor(index / exportColumns);
            const x = padding + col * (cellSize + gap);
            const y = headerHeight + padding + row * (cellHeight + gap);
            const innerSize = cellSize - 60;
            const labelEl = showQrValue
              ? `<text x="${x + cellSize / 2}" y="${y + cellSize + 24}" text-anchor="middle" font-family="Arial, sans-serif" font-size="18" font-weight="600" fill="#64748b">${escapeXml(bulkItems[index])}</text>`
              : "";
            return `
              <rect x="${x}" y="${y}" width="${cellSize}" height="${cellHeight}" rx="28" fill="#ffffff" stroke="#e2e8f0" stroke-width="2"/>
              <svg x="${x + 30}" y="${y + 30}" width="${innerSize}" height="${innerSize}" viewBox="${qrViewBox}" xmlns="http://www.w3.org/2000/svg">
                ${qrInner}
              </svg>
              ${labelEl}`;
          })
          .join("\n");
        const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="${width}" height="${height}" fill="#ffffff"/>
  ${makeSvgBrandHeader(width)}
  ${cells}
  ${makeSvgFooter(width, height)}
</svg>`;
        downloadSvgFile(svg, "bardata-bulk-qr.svg");
        return;
      }

      const barcodes = bulkItems.map((item) =>
        makeBarcodeSvg(item, {
          format: barcodeFormat,
          foreground,
          size,
          margin,
          showValue: showBulkValue,
        })
      );
      const cellWidth = barcodes.reduce((widest, { width }) => Math.max(widest, width + 100), 400);
      const cellHeight = barcodes.reduce((tallest, { height }) => Math.max(tallest, height + 80), 180);
      const width = padding * 2 + exportColumns * cellWidth + (exportColumns - 1) * gap;
      const height = headerHeight + padding + rows * cellHeight + (rows - 1) * gap + footerHeight;

      const cells = barcodes
        .map((barcode, index) => {
          const col = index % exportColumns;
          const row = Math.floor(index / exportColumns);
          const x = padding + col * (cellWidth + gap);
          const y = headerHeight + padding + row * (cellHeight + gap);
          const bx = x + (cellWidth - barcode.width) / 2;
          const by = y + (cellHeight - barcode.height) / 2;
          return `
            <rect x="${x}" y="${y}" width="${cellWidth}" height="${cellHeight}" rx="28" fill="#ffffff" stroke="#e2e8f0" stroke-width="2"/>
            <svg x="${bx}" y="${by}" width="${barcode.width}" height="${barcode.height}" viewBox="0 0 ${barcode.width} ${barcode.height}" xmlns="http://www.w3.org/2000/svg">
              ${barcode.inner}
            </svg>`;
        })
        .join("\n");

      const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="${width}" height="${height}" fill="#ffffff"/>
  ${makeSvgBrandHeader(width)}
  ${cells}
  ${makeSvgFooter(width, height)}
</svg>`;

      downloadSvgFile(svg, "bardata-bulk-barcodes.svg");
    } catch (err) {
      console.error("SVG export failed:", err);
      setError("Could not export SVG. Check the barcode value and format.");
    }
  };

  const downloadBulkPdf = async () => {
    if (mode !== "bulk" || bulkErrors.length) return;
    setExportNotice("");

    try {
      const { default: jsPDF } = await import("jspdf");
      const pdf = new jsPDF({ orientation: "p", unit: "mm", format: "a4", compress: true });
      const pageWidthMm = pdf.internal.pageSize.getWidth();
      const pageHeightMm = pdf.internal.pageSize.getHeight();
      const marginMm = 6;
      const usableWidthMm = pageWidthMm - marginMm * 2;
      const usableHeightMm = pageHeightMm - marginMm * 2;
      const exportColumns = Math.max(1, Number(columns));
      const cell = measureBulkCell();

      // Calculate how many complete rows fit on A4. Pages are then rendered
      // independently so a page boundary can never cut through a code.
      const maxCanvasHeight =
        getSheetWidth(cell.cellWidth, exportColumns) * (usableHeightMm / usableWidthMm);
      const rowsPerPage = getRowsThatFit(cell.cellHeight, maxCanvasHeight);
      const itemsPerPage = rowsPerPage * exportColumns;

      for (let offset = 0; offset < bulkItems.length; offset += itemsPerPage) {
        const pageItems = bulkItems.slice(offset, offset + itemsPerPage);
        const pageCanvas = await createSheetCanvas(pageItems, cell);

        if (offset > 0) pdf.addPage();

        const scale = Math.min(
          usableWidthMm / pageCanvas.width,
          usableHeightMm / pageCanvas.height
        );
        const renderedWidthMm = pageCanvas.width * scale;
        const renderedHeightMm = pageCanvas.height * scale;
        const x = (pageWidthMm - renderedWidthMm) / 2;

        pdf.addImage(
          pageCanvas.toDataURL("image/png"),
          "PNG",
          x,
          marginMm,
          renderedWidthMm,
          renderedHeightMm,
          undefined,
          "FAST"
        );
      }

      pdf.save(
        bulkType === "qr"
          ? "bardata-bulk-qr.pdf"
          : "bardata-bulk-barcodes.pdf"
      );
    } catch (err) {
      console.error("PDF export failed:", err);
      setError("Could not export PDF. Check the barcode value and format.");
    }
  };

  return (
    <GeneratorWorkspace
      {...{
        mode, setMode, bulkType, setBulkType, value, setValue, bulkValues,
        setBulkValues, barcodeFormat, setBarcodeFormat, foreground, setForeground,
        background, setBackground, size, setSize, margin, setMargin, columns,
        setColumns, showBulkValue, setShowBulkValue, showQrValue, setShowQrValue,
        qrDataUrl, error, exportNotice, bulkErrors, copied, barcodeRef, previewRef,
        bulkSheetRef, previewContainerRef, singleExampleValue, effectiveValue,
        usingBulkExamples, bulkItems, bulkPlaceholder, reset, copyValue,
        downloadPng, downloadSvg, downloadBulkPdf, barcodeFormats, qrPresets,
        ColorControl, BarcodePreview, QRCodePreview,
      }}
    />
  );
}
