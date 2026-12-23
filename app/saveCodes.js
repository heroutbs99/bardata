// Builds the PNG, SVG and PDF files. Everything happens in the browser.
import JsBarcode from "jsbarcode";
import QRCode from "qrcode";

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

// Saved codes get printed and scuffed, so they carry the most repair data that fits.
function qrLevel(value) {
  try {
    QRCode.create(value, { errorCorrectionLevel: "H" });
    return "H";
  } catch {
    return "M";
  }
}

// Shortens a long label from the front, because the end is what tells codes apart.
let ruler;
function fitLabel(text, maxWidth) {
  ruler ||= document.createElement("canvas").getContext("2d");
  ruler.font = "600 18px Arial, sans-serif";
  if (ruler.measureText(text).width <= maxWidth) return text;
  let end = text;
  while (end.length > 4 && ruler.measureText(`…${end}`).width > maxWidth) end = end.slice(1);
  return `…${end}`;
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
    errorCorrectionLevel: qrLevel(value),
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

async function createQRBulkExportCanvas({ bulkItems, foreground, size, margin, columns, showValue, cell }) {
  const exportColumns = Math.max(1, Number(columns));
  const qrSize = Math.max(280, Number(size) * 1.4);
  const labelHeight = showValue ? 36 : 0;
  const qrCanvases = await Promise.all(
    bulkItems.map((item) => createQrCanvas(item.content, { foreground, size: qrSize, margin, exportScale: 1 }))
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
      ctx.fillText(fitLabel(bulkItems[index].label, maxWidth), x + cellSize / 2, y + cellSize - 4);
    }
  });
  drawBrandFooter(ctx, width, height);
  return canvas;
}

const SVG_NS = "http://www.w3.org/2000/svg";

async function makeQrSvg(value, { foreground, margin }) {
  const svg = await QRCode.toString(value, {
    type: "svg",
    margin,
    color: { dark: foreground, light: "#ffffff" },
    errorCorrectionLevel: qrLevel(value),
  });
  return {
    viewBox: svg.match(/viewBox="([^"]+)"/)?.[1] || "0 0 33 33",
    inner: svg.replace(/<\?xml[^>]*\?>\s*/g, "").replace(/<!DOCTYPE[^>]*>\s*/g, "").replace(/<svg[^>]*>/, "").replace(/<\/svg>\s*$/, ""),
  };
}

function brandedSvg(width, height, content) {
  return `<svg xmlns="${SVG_NS}" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="${width}" height="${height}" fill="#ffffff"/>
  ${makeSvgBrandHeader(width)}
  ${content}
  ${makeSvgFooter(width, height)}
</svg>`;
}

const svgCard = (x, y, width, height) =>
  `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="28" fill="#ffffff" stroke="#e2e8f0" stroke-width="2"/>`;

async function singleSvg({ isQr, item, ...style }) {
  if (isQr) {
    const qr = await makeQrSvg(item.content, style);
    return brandedSvg(900, 880, `${svgCard(120, 144, 660, 660)}
  <svg x="150" y="174" width="600" height="600" viewBox="${qr.viewBox}" xmlns="${SVG_NS}">${qr.inner}</svg>`);
  }

  const barcode = makeBarcodeSvg(item.content, { ...style, showValue: true });
  const width = Math.max(900, barcode.width + 180);
  const cardWidth = width - 120;
  const cardHeight = barcode.height + 120;
  return brandedSvg(width, 124 + cardHeight + 82, `${svgCard(60, 124, cardWidth, cardHeight)}
  <svg x="${60 + (cardWidth - barcode.width) / 2}" y="184" width="${barcode.width}" height="${barcode.height}" viewBox="0 0 ${barcode.width} ${barcode.height}" xmlns="${SVG_NS}">${barcode.inner}</svg>`);
}

async function sheetSvg({ isQr, items, columns, ...style }) {
  const { gap, padding, headerHeight } = sheetLayout;
  const rows = Math.max(1, Math.ceil(items.length / columns));
  const place = (index, cellWidth, cellHeight) => ({
    x: padding + (index % columns) * (cellWidth + gap),
    y: headerHeight + padding + Math.floor(index / columns) * (cellHeight + gap),
  });

  if (isQr) {
    const codes = await Promise.all(items.map((item) => makeQrSvg(item.content, style)));
    const cell = Math.max(280, style.size + 120);
    const cellHeight = cell + 36;
    return brandedSvg(getSheetWidth(cell, columns), getSheetHeight(cellHeight, rows), codes.map((qr, index) => {
      const { x, y } = place(index, cell, cellHeight);
      return `${svgCard(x, y, cell, cellHeight)}
  <svg x="${x + 30}" y="${y + 30}" width="${cell - 60}" height="${cell - 60}" viewBox="${qr.viewBox}" xmlns="${SVG_NS}">${qr.inner}</svg>
  <text x="${x + cell / 2}" y="${y + cell + 8}" text-anchor="middle" font-family="Arial, sans-serif" font-size="18" font-weight="600" fill="#64748b">${escapeXml(fitLabel(items[index].label, cell - 48))}</text>`;
    }).join("\n"));
  }

  const codes = items.map((item) => makeBarcodeSvg(item.content, { ...style, showValue: true }));
  const cellWidth = codes.reduce((widest, { width }) => Math.max(widest, width + 100), 400);
  const cellHeight = codes.reduce((tallest, { height }) => Math.max(tallest, height + 80), 180);
  return brandedSvg(getSheetWidth(cellWidth, columns), getSheetHeight(cellHeight, rows), codes.map((barcode, index) => {
    const { x, y } = place(index, cellWidth, cellHeight);
    return `${svgCard(x, y, cellWidth, cellHeight)}
  <svg x="${x + (cellWidth - barcode.width) / 2}" y="${y + (cellHeight - barcode.height) / 2}" width="${barcode.width}" height="${barcode.height}" viewBox="0 0 ${barcode.width} ${barcode.height}" xmlns="${SVG_NS}">${barcode.inner}</svg>`;
  }).join("\n"));
}

const style = { foreground: "#000000", margin: 3 };
const sheetSize = 220;
const sheetBar = (sheetSize / 320) * 2.8 * 1.8; // width of the thinnest bar on a sheet, in pixels
const thinnestBar = 0.25; // on paper, in mm
const paper = { width: 198 }; // A4 without its edges, in mm

// `items` are { content, label }. Saving starts a download.
export async function saveSingle(type, { isQr, item, format }) {
  const options = { ...style, format, size: isQr ? 320 : 220 };
  const name = `${safeFileName(`${isQr ? "qr" : "barcode"}-${item.label}`)}-bardata`;
  if (type === "svg") {
    downloadSvgFile(await singleSvg({ isQr, item, ...options }), `${name}.svg`);
    return;
  }
  const canvas = await createSingleExportCanvas({ ...options, mode: isQr ? "qr" : "barcode", value: item.content, barcodeFormat: format });
  downloadBlob(await canvasToPngBlob(canvas), `${name}.png`);
}

// Returns how many images a PNG sheet was split into, and how many codes went in each row.
export async function saveSheet(type, { isQr, items, format, columns: wanted }) {
  let columns = wanted;
  const name = isQr ? "bardata-bulk-qr" : "bardata-bulk-barcodes";
  const options = { ...style, size: sheetSize };

  if (type === "svg") {
    downloadSvgFile(await sheetSvg({ isQr, items, columns, format, ...options }), `${name}.svg`);
    return { sheets: 1, columns };
  }

  const values = items.map((item) => item.content);
  const cell = isQr
    ? measureQrCell({ size: sheetSize, showValue: true })
    : measureBarcodeCell({ ...options, bulkItems: values, barcodeFormat: format, showBulkValue: true });
  // One long value makes every cell wider. Use fewer in a row on paper before the bars get too thin to scan.
  if (type === "pdf" && !isQr) {
    while (columns > 1 && (sheetBar * paper.width) / getSheetWidth(cell.cellWidth, columns) < thinnestBar) columns--;
  }
  const makeSheet = (from, to) => isQr
    ? createQRBulkExportCanvas({ ...options, bulkItems: items.slice(from, to), columns, showValue: true, cell })
    : createBulkExportCanvas({ ...options, bulkItems: values.slice(from, to), barcodeFormat: format, columns, showBulkValue: true, cell });

  if (type === "pdf") {
    await savePdf({ name, count: items.length, columns, cell, makeSheet });
    return { sheets: 1, columns };
  }

  const perSheet = getRowsPerPng(cell, columns, Math.ceil(items.length / columns)) * columns;
  if (items.length <= perSheet) {
    downloadBlob(await canvasToPngBlob(await makeSheet(0, items.length)), `${name}.png`);
    return { sheets: 1, columns };
  }

  // Too large for one image, so save several full-size sheets in a ZIP.
  const { zipSync } = await import("fflate");
  const files = {};
  let sheets = 0;
  for (let from = 0; from < items.length; from += perSheet) {
    const canvas = await makeSheet(from, from + perSheet);
    const blob = await canvasToPngBlob(canvas);
    canvas.width = 0;
    sheets += 1;
    files[`${name}-${String(sheets).padStart(2, "0")}.png`] = new Uint8Array(await blob.arrayBuffer());
  }
  // PNG data is already compressed, so store it as is.
  downloadBlob(new Blob([zipSync(files, { level: 0 })], { type: "application/zip" }), `${name}.zip`);
  return { sheets, columns };
}

async function savePdf({ name, count, columns, cell, makeSheet }) {
  const { default: jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ orientation: "p", unit: "mm", format: "a4", compress: true });
  const edge = 6;
  const pageWidth = pdf.internal.pageSize.getWidth();
  const usableWidth = pageWidth - edge * 2;
  const usableHeight = pdf.internal.pageSize.getHeight() - edge * 2;

  // Only whole rows go on a page, so a page break never cuts through a code.
  const maxCanvasHeight = getSheetWidth(cell.cellWidth, columns) * (usableHeight / usableWidth);
  const perPage = getRowsThatFit(cell.cellHeight, maxCanvasHeight) * columns;

  for (let from = 0; from < count; from += perPage) {
    const canvas = await makeSheet(from, from + perPage);
    if (from > 0) pdf.addPage();
    const scale = Math.min(usableWidth / canvas.width, usableHeight / canvas.height);
    const width = canvas.width * scale;
    pdf.addImage(canvas.toDataURL("image/png"), "PNG", (pageWidth - width) / 2, edge, width, canvas.height * scale, undefined, "FAST");
    canvas.width = 0;
  }
  pdf.save(`${name}.pdf`);
}
