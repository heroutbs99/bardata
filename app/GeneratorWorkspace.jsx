"use client";

/* QR previews use data URLs so exported and displayed pixels stay crisp. */
/* eslint-disable @next/next/no-img-element */

import { useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowDownToLine, ArrowUpRight, Barcode, Check, ChevronDown, CircleHelp,
  Copy, FileImage, FileText, Layers, LockKeyhole, Maximize2, Minus, Plus,
  QrCode, RotateCcw, ScanLine, ShieldCheck, SlidersHorizontal, X,
  AlertCircle, LoaderCircle, Sparkles, Info,
} from "lucide-react";
import BrandMark from "./BrandMark";
import styles from "./generator.module.css";

function RangeField({ label, value, min, max, onChange, unit = "" }) {
  return (
    <label className={styles.rangeField}>
      <span>{label}<output>{value}{unit}</output></span>
      <input
        aria-label={label}
        type="range" min={min} max={max} value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        style={{ "--range-fill": `${((value - min) / (max - min)) * 100}%` }}
      />
    </label>
  );
}

export default function GeneratorWorkspace({
  mode, setMode, bulkType, setBulkType, value, setValue, bulkValues, setBulkValues,
  barcodeFormat, setBarcodeFormat, foreground, setForeground, background,
  setBackground, size, setSize, margin, setMargin, columns, setColumns,
  showBulkValue, setShowBulkValue, showQrValue, setShowQrValue, qrDataUrl,
  error, exportNotice, bulkErrors, copied, barcodeRef, previewRef, bulkSheetRef,
  previewContainerRef, singleExampleValue, usingBulkExamples,
  bulkItems, bulkPlaceholder, reset, copyValue, downloadPng, downloadSvg,
  downloadBulkPdf, barcodeFormats, qrPresets, ColorControl, BarcodePreview, QRCodePreview,
}) {
  const [exportFormat, setExportFormat] = useState("png");
  const [exporting, setExporting] = useState(false);
  const [zoom, setZoom] = useState(100);
  const [mobileCustomize, setMobileCustomize] = useState(false);
  const helpRef = useRef(null);
  const textRef = useRef(null);
  const isBulk = mode === "bulk";
  const isQr = mode === "qr" || (isBulk && bulkType === "qr");
  const isExample = isBulk ? usingBulkExamples : !value.trim();
  const codeCount = isBulk ? bulkItems.length : 1;
  const typeName = isQr ? "QR code" : "barcode";
  const selectedFormat = !isBulk && exportFormat === "pdf" ? "png" : exportFormat;
  const hasErrors = Boolean(error || (isBulk && bulkErrors.length));
  const displayValue = isBulk ? bulkValues : value;
  const updateValue = isBulk ? setBulkValues : setValue;
  const foregroundPresets = ["#111827", "#171713", "#747168", "#a47700"];

  function selectType(type) {
    if (isBulk) setBulkType(type);
    else setMode(type);
  }

  function selectQuantity(bulk) {
    setBulkType(isQr ? "qr" : "barcode");
    setMode(bulk ? "bulk" : isQr ? "qr" : "barcode");
    setZoom(100);
  }

  async function handleDownload() {
    if (exporting || hasErrors) return;
    setExporting(true);
    try {
      if (selectedFormat === "svg") await downloadSvg();
      else if (selectedFormat === "pdf") await downloadBulkPdf();
      else await downloadPng();
    } finally {
      setExporting(false);
    }
  }

  const errorMessage = error || (bulkErrors.length
    ? `${bulkErrors.length} invalid value${bulkErrors.length === 1 ? "" : "s"}. ${isQr ? "Shorten the highlighted content." : `Check your data or choose a different barcode format.`}`
    : "");

  return (
    <main className={`${styles.studio} ${styles.generatorLayout}`}>
      <a href="#code-content" className={styles.skipLink}>Skip to generator</a>
      <header className={styles.header}>
        <Link className={styles.brand} href="/" aria-label="BarData home">
          <BrandMark /><span>BarData</span>
        </Link>
        <span className={styles.headerDivider} />
        <span className={styles.productName}>Barcode &amp; QR code studio</span>
        <div className={styles.headerRight}>
          <span className={styles.privacyBadge}><LockKeyhole size={13} /> Your data stays yours</span>
          <button className={styles.textButton} onClick={() => helpRef.current?.showModal()}><CircleHelp size={15} /> Quick guide</button>
          <a href="https://tcfella.com" target="_blank" rel="noopener noreferrer" className={styles.makerLink}>by tcfella<ArrowUpRight size={14} /></a>
        </div>
      </header>

      <div className={styles.appBody}>
        <nav className={styles.toolRail} aria-label="Code type">
          <span className={styles.railLabel}>CREATE</span>
          <button onClick={() => selectType("barcode")} aria-pressed={!isQr} className={!isQr ? styles.activeTool : ""}>
            <Barcode size={24} strokeWidth={1.6} /><span>Barcode</span>
          </button>
          <button onClick={() => selectType("qr")} aria-pressed={isQr} className={isQr ? styles.activeTool : ""}>
            <QrCode size={23} strokeWidth={1.6} /><span>QR code</span>
          </button>
          <div className={styles.railBottom}>
            <Link href="/about" className={styles.aboutLink}><Info size={20} strokeWidth={1.6} /><span>About us</span></Link>
            <span className={styles.railFree}><span className={styles.railDot} />Always free</span>
          </div>
        </nav>

        <div className={styles.workspace}>
          <div className={styles.workspaceHeading}>
            <div><p className={styles.eyebrow}>CREATE ONLINE. DOWNLOAD. PRINT.</p><h1>Free barcode &amp; <span>QR code generator</span></h1></div>
            <div className={styles.workspaceNote}><ScanLine size={19} /><span>Barcodes for inventory, labels &amp; print.<br /><strong>QR codes for links, Wi-Fi &amp; more.</strong></span></div>
          </div>

          <div className={styles.workbench} data-customize={mobileCustomize}>
            <section className={styles.editor} aria-label="Code editor">
              <div className={styles.contentDock}>
                <div className={styles.sectionHeading}><span className={styles.step}>01</span><h2>Your content</h2><span className={styles.sectionAside}>Start here</span></div>
                <div className={styles.quantityTabs} role="group" aria-label="Number of codes">
                  <button aria-pressed={!isBulk} className={!isBulk ? styles.selectedTab : ""} onClick={() => selectQuantity(false)}><ScanLine size={15} /> Single code</button>
                  <button aria-pressed={isBulk} className={isBulk ? styles.selectedTab : ""} onClick={() => selectQuantity(true)}><Layers size={15} /> Bulk sheet</button>
                </div>
                <div className={styles.formatField}>
                  <label htmlFor={isQr ? "qr-preset" : "barcode-format"}>{isQr ? "Content type" : "Barcode format"}</label>
                  <div className={styles.selectWrap}>
                    {isQr ? (
                      <select id="qr-preset" key={mode + bulkType} defaultValue="" onChange={(event) => updateValue(event.target.value)}>
                        <option value="" disabled>URL, text, or choose an example</option>
                        {qrPresets.map((preset) => <option key={preset.label} value={preset.value}>{preset.label}</option>)}
                      </select>
                    ) : (
                      <select id="barcode-format" value={barcodeFormat} onChange={(event) => setBarcodeFormat(event.target.value)}>
                        {barcodeFormats.map((format) => <option key={format.value} value={format.value}>{format.label}</option>)}
                      </select>
                    )}
                    <ChevronDown size={14} aria-hidden="true" />
                  </div>
                </div>

                <div className={styles.valueHeading}>
                  <label htmlFor="code-content">{isBulk ? `Your ${typeName} values` : isQr ? "Your link or text" : "Your barcode value"}</label>
                  <div><button onClick={copyValue} title="Copy values" aria-label={copied ? "Values copied" : "Copy values"}>{copied ? <Check size={14} /> : <Copy size={14} />}</button>
                    {displayValue && <button onClick={() => { updateValue(""); textRef.current?.focus(); }} title="Clear current values" aria-label="Clear current values"><X size={14} /></button>}</div>
                </div>
                <div className={`${styles.valueEditor} ${isBulk ? styles.bulkEditor : ""}`} data-invalid={hasErrors}>
                  <textarea id="code-content" ref={textRef} value={displayValue} onChange={(event) => updateValue(event.target.value)} placeholder={isBulk ? bulkPlaceholder : singleExampleValue} spellCheck={false} aria-describedby="content-hint" aria-invalid={hasErrors} />
                  <div className={styles.editorFoot}><span>{isBulk ? "One value per line" : "Updates as you type"}</span><span>{isExample ? `${codeCount} example${codeCount === 1 ? "" : "s"}` : isBulk ? `${codeCount} values` : `${value.length} characters`}</span></div>
                </div>
                <p className={styles.inputHint} id="content-hint">{isExample ? <><Sparkles size={12} /> Example data is shown until you add your own.</> : <><Check size={12} /> Your changes appear instantly in the preview.</>}</p>
              </div>

              <div className={styles.customizeHeading}><span className={styles.step}>02</span><h2>Make it yours</h2><button className={styles.mobileCustomize} aria-expanded={mobileCustomize} aria-controls="appearance-settings" onClick={() => setMobileCustomize(!mobileCustomize)}>{mobileCustomize ? "Done" : "Customize"}<ChevronDown size={13} /></button><button onClick={reset} className={styles.textButton} title="Reset appearance; keep your content"><RotateCcw size={12} /> Reset style</button></div>
              <div className={styles.settingsScroll} id="appearance-settings" role="region" aria-label="Design settings" tabIndex={0}>
                <div className={styles.settingGroup}>
                  <div className={styles.settingTitle}><SlidersHorizontal size={14} /><h3>Color &amp; canvas</h3></div>
                  <div className={styles.colorFields}>
                    <div><span className={styles.fieldLabel}>Code color</span><div className={styles.colorControl}><ColorControl label="Foreground" value={foreground} onChange={setForeground} /></div></div>
                    <div><span className={styles.fieldLabel}>Preview background</span><div className={styles.backgroundTabs} role="group" aria-label="Preview background"><button aria-pressed={background === "transparent"} onClick={() => setBackground("transparent")}><span className={styles.noneSwatch} />None</button><button aria-pressed={background !== "transparent"} onClick={() => setBackground("#ffffff")}><span className={styles.whiteSwatch} />Color</button></div></div>
                  </div>
                  {background !== "transparent" && <div className={styles.backgroundPicker}><ColorControl label="Background" value={background} onChange={setBackground} /></div>}
                  <div className={styles.swatches}><span>Quick picks</span>{foregroundPresets.map((color) => <button key={color} style={{ background: color }} onClick={() => setForeground(color)} aria-label={`Set code color to ${color}`} aria-pressed={foreground === color}>{foreground === color && <Check size={12} color="white" />}</button>)}</div>
                </div>
                <div className={styles.settingGroup}>
                  <div className={styles.settingTitle}><Maximize2 size={14} /><h3>Size &amp; spacing</h3></div>
                  <div className={styles.rangeGrid}><RangeField label="Code size" value={size} min={220} max={620} onChange={setSize} unit=" px" /><RangeField label="Quiet margin" value={margin} min={0} max={8} onChange={setMargin} /></div>
                </div>
                {isBulk && <div className={styles.settingGroup}>
                  <div className={styles.settingTitle}><Layers size={14} /><h3>Sheet layout</h3></div>
                  <div className={styles.columnsRow}><span>Columns</span><div role="group" aria-label="Sheet columns">{[1, 2, 3, 4, 5].map((count) => <button key={count} aria-pressed={columns === count} onClick={() => setColumns(count)}>{count}</button>)}</div></div>
                  <label className={styles.toggleRow}><span>Show values below codes</span><input type="checkbox" checked={isQr ? showQrValue : showBulkValue} onChange={(event) => isQr ? setShowQrValue(event.target.checked) : setShowBulkValue(event.target.checked)} /><i aria-hidden="true" /></label>
                </div>}
                <div className={styles.scanTip}><ScanLine size={17} /><p><strong>A little space makes a difference.</strong>Keep a clear margin and a dark code on a light background for easier scanning.</p></div>
                <section className={styles.generatorIntro} aria-labelledby="barcode-uses">
                  <h3 id="barcode-uses">Barcodes for everyday work</h3>
                  <p>Generate barcodes for inventory, product labels, and shipping cartons. Choose Code 128 for SKUs, or EAN-13 and UPC-A for existing retail product numbers.</p>
                  <p>Need a full sheet? Paste one value per line to create bulk barcodes or QR codes. Download PNG images, scalable SVG artwork, or printable bulk PDF sheets, without an account.</p>
                  <Link href="/about#using-bardata">Explore barcode formats &amp; uses <ArrowUpRight size={13} /></Link>
                </section>
              </div>
              <div className={styles.editorPrivacy}><ShieldCheck size={13} /> Generated in your browser. No account needed.</div>
            </section>

            <section className={styles.previewPanel} aria-label="Code preview and downloads">
              <div className={styles.previewHeading}>
                <div><span className={styles.liveDot} /><h2>{isQr ? "QR code preview" : "Barcode preview"}</h2><span className={styles.previewBadge}>{isExample ? "EXAMPLE" : "YOUR DESIGN"}</span></div>
                <div className={styles.zoomControls} role="group" aria-label="Preview zoom"><button aria-label="Zoom out" disabled={zoom <= 60} onClick={() => setZoom(Math.max(60, zoom - 20))}><Minus size={13} /></button><button onClick={() => setZoom(100)} title="Reset preview zoom">{zoom}%</button><button aria-label="Zoom in" disabled={zoom >= 160} onClick={() => setZoom(Math.min(160, zoom + 20))}><Plus size={13} /></button></div>
              </div>
              <div className={styles.canvasInfo}><span>{isBulk ? "LABEL SHEET" : "SINGLE CODE"}<i />{isQr ? "QR CODE" : barcodeFormat}</span><span>{isBulk ? `${codeCount} codes / ${columns} columns` : `${size} px`}</span></div>

              <div className={styles.previewCanvas} ref={previewContainerRef} data-plain={background === "transparent"} data-single={!isBulk} role="region" aria-label="Scrollable code preview" tabIndex={0}>
                <div className={styles.previewPaper} style={{ "--zoom": zoom / 100, backgroundColor: background === "transparent" ? "#ffffff" : background }}>
                  <div className={styles.paperHeading}><span><Barcode size={15} /> BarData</span><span>{isBulk ? "YOUR CODE COLLECTION" : "MADE TO CONNECT"}</span></div>
                  {isBulk ? (
                    <div ref={bulkSheetRef} className={`${styles.codeGrid} ${isQr ? styles.qrGrid : ""}`} style={{ "--columns": columns }}>
                      {bulkItems.map((item, index) => <div className={styles.codeCell} key={`${index}-${item}`} data-invalid={bulkErrors.includes(item)}>
                        {bulkErrors.includes(item) ? <div className={styles.invalidCode}><AlertCircle size={23} /><strong>Check value {index + 1}</strong><span>{item}</span></div> : isQr ? <><QRCodePreview value={item} foreground={foreground} size={size} margin={margin} />{showQrValue && <p className={styles.qrValue}>{item}</p>}</> : <BarcodePreview value={item} format={barcodeFormat} foreground={foreground} background="#ffffff" size={size} margin={margin} showValue={showBulkValue} />}
                      </div>)}
                    </div>
                  ) : <div className={styles.singleCode} ref={previewRef}>
                    {isQr ? (error ? <div className={styles.invalidCode}><AlertCircle size={28} /><strong>Check your content</strong></div> : qrDataUrl && <img src={qrDataUrl} alt="Generated QR code" style={{ width: Number(size) * zoom / 100, imageRendering: "pixelated" }} />) : <><svg ref={barcodeRef} aria-label="Generated barcode" role="img" />{error && <div className={styles.invalidCode}><AlertCircle size={28} /><strong>Check your barcode value</strong></div>}</>}
                  </div>}
                  <div className={styles.paperFooter}><span>{String(codeCount).padStart(2, "0")} {codeCount === 1 ? "CODE" : "CODES"}</span><span>Created with BarData<span className={styles.yellowDot}>.</span></span></div>
                </div>
              </div>

              <div className={styles.previewStatus} aria-live="polite">{hasErrors ? <span className={styles.errorStatus} role="alert"><AlertCircle size={14} />{errorMessage}</span> : <><span><Check size={13} />{exportNotice || (isExample ? "Previewing example data" : `${codeCount} ${typeName}${codeCount === 1 ? "" : "s"} ready`)}</span><span>Scan to test before printing</span></>}</div>
              <div className={styles.exportBar}>
                <div className={styles.exportHeading}><span className={styles.step}>03</span><div><h2>{isQr ? "Download QR codes" : "Download barcodes"}</h2><p>{selectedFormat === "svg" ? "Vector artwork. Scales beautifully." : selectedFormat === "pdf" ? "A4 sheets. Ready for your printer." : "High-quality image. Ready to share."}</p></div></div>
                <div className={styles.exportActions}><div className={styles.exportFormats} role="group" aria-label="Download format">{["png", "svg", ...(isBulk ? ["pdf"] : [])].map((format) => <button key={format} aria-pressed={selectedFormat === format} onClick={() => setExportFormat(format)} disabled={exporting}>{format.toUpperCase()}</button>)}</div><button className={styles.downloadButton} onClick={handleDownload} disabled={hasErrors || exporting}>{exporting ? <LoaderCircle size={16} className={styles.spinner} /> : <ArrowDownToLine size={16} />}<span>{exporting ? "Preparing…" : `Download ${selectedFormat.toUpperCase()}`}</span></button></div>
              </div>
            </section>
          </div>
          <footer className={styles.footer}><span>Free barcodes &amp; QR codes. Made by tcfella.</span><div><span>Free to create. Free to keep.</span><Link href="/about">About us <ArrowUpRight size={12} /></Link></div></footer>
        </div>
      </div>

      <dialog ref={helpRef} className={styles.helpDialog} aria-labelledby="guide-title" onClick={(event) => { if (event.target === event.currentTarget) helpRef.current.close(); }}>
        <div className={styles.dialogContent}>
          <div className={styles.dialogHeading}><BrandMark /><button aria-label="Close guide" onClick={() => helpRef.current.close()}><X size={20} /></button></div>
          <p className={styles.eyebrow}>A LITTLE HELP TO GET GOING</p><h2 id="guide-title">From data to download.</h2><p>Free online QR code and barcode generation, right in your browser.</p>
          <div className={styles.guideSteps}><div><span>01</span><h3>Add your content</h3><p>Choose barcode or QR code. Make one code, or paste one value per line for a bulk sheet. Empty fields show examples.</p></div><div><span>02</span><h3>Find your look</h3><p>Pick a code color, adjust the size and margin, and choose your sheet columns. The preview updates as you work.</p></div><div><span>03</span><h3>Make it yours to keep</h3><p>Download PNG for images, SVG for scalable artwork, or a PDF for bulk printing. Exports include BarData branding on a white sheet.</p></div></div>
          <details><summary>Which barcode format should I use?</summary><p>CODE128 works well for SKUs and general text. Use EAN-13 or UPC-A for retail codes, CODE39 for inventory, ITF-14 for cartons, and MSI for numeric labels. Retail formats require a valid length and check digit.</p></details>
          <details><summary>What can a QR code contain?</summary><p>Website links, plain text, email addresses, phone numbers, and Wi-Fi details. Choose a content example to see the right format, then replace it with your own details. Always scan a test copy.</p></details>
          <details><summary>How is my data handled?</summary><p>The content you enter is processed in your browser. BarData records basic website visits but does not send your code content to an analytics service. No account is required.</p></details>
          <div className={styles.guideDownloads}><FileImage size={15} /> PNG<span>·</span>SVG<span>·</span><FileText size={15} />PDF</div>
        </div>
      </dialog>
    </main>
  );
}
