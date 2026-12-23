"use client";

import { memo, useCallback, useEffect, useMemo, useRef } from "react";
import BrandMark from "./BrandMark";
import HelpDialog from "./HelpDialog";
import { useBox } from "./hooks";
import { barcodeFormats, qrKinds } from "@/lib/codes";
import { arrangeCodes, fullSize, rowChoices, singleSize } from "@/lib/code-sizes";
import styles from "./generator.module.css";

function Segments({ label, choices, className = "" }) {
  return (
    <div role="group" aria-label={label} className={`${styles.segments} ${className}`}>
      {choices.map(({ name, on, off, pick }) => (
        <button key={name} type="button" aria-pressed={on} disabled={off} onClick={pick}>{name}</button>
      ))}
    </div>
  );
}

function Art({ code, art, label }) {
  const { n, d } = code.shape;
  const square = art.w === art.h;
  return (
    <svg
      viewBox={`0 0 ${n} ${square ? n : 10}`} preserveAspectRatio="none" shapeRendering="crispEdges"
      style={{ width: art.w, height: art.h }} className={styles.art}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    >
      <path d={d} fill="#000" />
    </svg>
  );
}

// On a Mac, Ctrl + click opens the right-click menu instead of sending a click.
const isMac = () => /Mac/.test(navigator.platform);

// In full screen and on phones a card has no visible edges, so only the code
// and its label (and a little around them) count as a click on that code.
function missedCode(event) {
  if (!event.detail) return false; // pressed with the keyboard
  const parts = [...event.currentTarget.children].map((part) => part.getBoundingClientRect());
  const near = 14;
  return event.clientX < Math.min(...parts.map((part) => part.left)) - near || event.clientX > Math.max(...parts.map((part) => part.right)) + near
    || event.clientY < Math.min(...parts.map((part) => part.top)) - near || event.clientY > Math.max(...parts.map((part) => part.bottom)) + near;
}

const Card = memo(function Card({ code, art, label, span, minHeight, isQr, on, faded, marked, choose, phone, full }) {
  const menuAt = useRef(0);
  const click = (event) => {
    if (isMac() && event.ctrlKey && event.timeStamp - menuAt.current < 500) return; // already counted below
    const range = event.shiftKey, add = event.ctrlKey || event.metaKey;
    choose(code.line, { add, range, blank: !add && !range && (full || phone) && missedCode(event) });
  };
  const menu = (event) => {
    if (!isMac() || !event.ctrlKey) return;
    event.preventDefault();
    menuAt.current = event.timeStamp;
    choose(code.line, { add: true, range: event.shiftKey });
  };
  const style = { gridColumn: `span ${span}`, minHeight: phone && !full ? undefined : minHeight };

  // One that can't be made isn't a button, so it can never be selected. Shift + click still selects up to it.
  if (!code.shape) {
    return (
      <div data-line={code.line} className={styles.card} data-bad data-faded={faded} data-marked={marked} style={style} onClick={(event) => { if (event.shiftKey) click(event); }}>
        <span className={styles.cardLabel}>{label}</span><span className={styles.cardProblem}>{phone ? code.problem.short : code.problem.why}</span>
      </div>
    );
  }

  return (
    <button
      type="button" data-line={code.line} aria-pressed={on} onClick={click} onContextMenu={menu} onMouseDown={(event) => { if (event.shiftKey) event.preventDefault(); }}
      aria-label={`${isQr ? "QR code" : "Barcode"} for ${code.value}`}
      className={styles.card} data-faded={faded} data-marked={marked} style={style}
    >
      {!art.tooSmall ? (
        <><Art code={code} art={art} /><span className={styles.cardLabel}>{label}</span></>
      ) : (
        <><span className={styles.cardLabel}>{label}</span><span className={styles.cardProblem}>{phone ? "Too long to show" : "Too long to scan at this size. Try a QR code."}</span></>
      )}
    </button>
  );
});

// A scrolling grid of codes, used on the main screen and in full screen.
function CodeGrid({ layout, minHeight, isQr, picked, pick, choosing, line, phone, full, gridRef, ready }) {
  const { cards } = layout;
  const choose = useCallback((at, how) => pick(at, { ...how, cards }), [pick, cards]);
  return (
    <div ref={gridRef} className={styles.grid} data-ready={ready} data-choosing={choosing} style={{ "--columns": layout.columns }}>
      {cards.map((card) => (
        <Card
          key={card.code.line} {...{ minHeight, isQr, choose, phone, full }} code={card.code} art={card.art} label={card.label} span={card.span}
          on={picked.has(card.code.line)} faded={picked.size > 0 && !picked.has(card.code.line)} marked={!full && line === card.code.line}
        />
      ))}
    </div>
  );
}

function useLayout({ codes, isQr, wanted, phone, full }) {
  const [gridRef, box] = useBox();
  const ready = box.width > 0;
  const layout = useMemo(
    () => arrangeCodes(codes, { isQr, wanted, phone, full, box }),
    [codes, isQr, wanted, phone, full, box]
  );
  return { gridRef, layout, ready };
}

function FullScreen({ many, isQr, codes, single, wanted, setWanted, phone, countText, picked, pick, choosing, clearPick, closeScan }) {
  const { gridRef, layout, ready } = useLayout({ codes: many ? codes : [], isQr, wanted, phone, full: true });
  const [oneRef, box] = useBox();
  const doneRef = useRef(null);
  const art = !many && single.shape && fullSize(single, { isQr, box });

  useEffect(() => {
    const before = document.activeElement;
    doneRef.current?.focus({ preventScroll: true });
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = "";
      before?.focus?.({ preventScroll: true });
    };
  }, []);

  return (
    <div role="dialog" aria-modal="true" aria-label="Full screen" className={styles.scan} onClick={clearPick}>
      <div className={styles.scanBar}>
        <p>{many ? countText : ""}</p>
        {many && !phone && (
          <div className={styles.scanRows}><span>In a row</span>
            <Segments label="Codes in a row" choices={rowChoices(isQr, phone).map((n) => ({ name: String(n), on: layout.columns === n, off: n > layout.max, pick: () => setWanted(n) }))} />
          </div>
        )}
        <div><button ref={doneRef} type="button" className={styles.main} onClick={closeScan}>Done</button></div>
      </div>
      {many ? <CodeGrid {...{ layout, isQr, picked, pick, choosing, phone, gridRef, ready }} minHeight={layout.minHeight} full /> : (
        <div ref={oneRef} className={styles.scanOne} data-ready={box.width > 0}>
          {single.shape && !art.tooSmall
            ? <><Art code={single} art={art} label={`${isQr ? "QR code" : "Barcode"} for ${single.value}`} /><p>{single.label}</p></>
            : <p>{single.problem?.why || "This is too long to show here. Try a QR code."}</p>}
        </div>
      )}
      {!many && <p className={styles.scanTip}>Won’t scan? Turn up your screen brightness.</p>}
    </div>
  );
}

function SaveButtons({ many, saving, save, columns, count = 0 }) {
  return (
    <section className={styles.setting} data-save>
      <h2>{saving ? "Saving…" : count ? `Save ${count} selected` : many ? "Save or print all" : "Save or print"}</h2>
      <div className={styles.saveRow}>
        {["PNG", "SVG", many ? "PDF" : "Print"].map((name) => (
          <button key={name} type="button" className={styles.soft} disabled={saving} onClick={() => save(name.toLowerCase(), columns)}>{name}</button>
        ))}
      </div>
    </section>
  );
}

// Panels on a laptop. On a phone, a sheet that slides over the codes.
function Settings({ children, open, close, dark, toggleDark, openHelp }) {
  return (
    <div className={styles.settings} data-open={open} data-keep={open || undefined}>
      <button type="button" className={styles.scrim} onClick={close} aria-label="Close options" tabIndex={-1} />
      <div className={styles.sheet}>
        <div className={styles.sheetHead}><h2>Options</h2><button type="button" className={styles.main} onClick={close}>Done</button></div>
        {children}
        <div className={styles.sheetMore}>
          <button type="button" className={styles.soft} onClick={toggleDark}>{dark ? "Switch to light" : "Switch to dark"}</button>
          <button type="button" className={styles.soft} onClick={openHelp}>Help</button>
        </div>
      </div>
    </div>
  );
}

function FullScreenIcon() {
  return (
    <svg width="1.25rem" height="1.25rem" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M8 21H5a2 2 0 0 1-2-2v-3M16 21h3a2 2 0 0 0 2-2v-3" />
    </svg>
  );
}

export default function GeneratorWorkspace(props) {
  const {
    isQr, changeType, many, setMany, phone, dark, toggleDark, isExample, format, setFormat, qrKind, setQrKind, kind,
    size, setSize, single, typed, setTyped, singleExample, isWifi, wifi, setWifi, countText, codes, lines, list, setList,
    line, setLine, picked, pick, choosing, clearPick, wanted, setWanted, panel, setPanel, scanning, openScan, closeScan, saving, save, notice,
  } = props;
  const helpRef = useRef(null);
  const stageRef = useRef(null);
  const { gridRef, layout, ready } = useLayout({ codes: many ? codes : [], isQr, wanted, phone, full: false });
  const [oneRef, box] = useBox();
  const art = single.shape && singleSize(single, { isQr, box, size, phone });
  const badLines = useMemo(() => new Set(codes.filter((code) => code.problem).map((code) => code.line)), [codes]);
  const closePanel = () => setPanel("");
  const openHelp = () => { closePanel(); helpRef.current?.showModal(); };

  // The line you are on lights up its code and brings it into view.
  function followCaret(event) {
    const { value, selectionStart } = event.target;
    const next = value.trim() ? value.slice(0, selectionStart).split("\n").length - 1 : null;
    if (next === line) return;
    setLine(next);
    const stage = stageRef.current;
    const card = stage?.querySelector(`[data-line="${next}"]`);
    if (card && (card.offsetTop < stage.scrollTop || card.offsetTop + card.offsetHeight > stage.scrollTop + stage.clientHeight)) stage.scrollTop = card.offsetTop;
  }

  const typeTitle = isQr ? "What it holds" : "Barcode type";
  const typeSetting = (
    <section className={styles.setting}>
      <h2 id="type-title">{typeTitle}</h2>
      {isQr ? (
        <select aria-labelledby="type-title" value={qrKind} onChange={(event) => setQrKind(event.target.value)}>
          {qrKinds.filter((item) => !many || !item.singleOnly).map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
      ) : (
        <select aria-labelledby="type-title" value={format} onChange={(event) => setFormat(event.target.value)}>
          {barcodeFormats.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
      )}
    </section>
  );
  const sheetProps = { open: panel === "options", close: closePanel, dark, toggleDark, openHelp };
  const fullButton = <button type="button" className={`${styles.main} ${styles.fullButton}`} onClick={openScan}><FullScreenIcon />Full screen</button>;

  return (
    <>
      <div className={`${styles.theme} ${styles.app}`} data-many={many} inert={scanning} onClick={clearPick}>
        <a href={many ? "#values" : "#value"} className={styles.skip}>Skip to your {many ? "values" : "value"}</a>
        <header className={styles.header}>
          <div className={styles.brand}><BrandMark className={styles.mark} /><div><p>BarData</p><h1>Free barcode &amp; QR code generator</h1></div></div>
          <Segments label="Kind of code" className={styles.kinds} choices={[
            { name: "Barcode", on: !isQr, pick: () => changeType(false) }, { name: "QR code", on: isQr, pick: () => changeType(true) },
          ]} />
          <Segments label="How many codes" className={styles.amounts} choices={[
            { name: "Single", on: !many, pick: () => setMany(false) }, { name: "Multiple", on: many, pick: () => setMany(true) },
          ]} />
          <div className={styles.tools}>
            <button type="button" onClick={toggleDark} aria-label={dark ? "Switch to light" : "Switch to dark"}>
              <svg width="1.25rem" height="1.25rem" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                {dark ? <><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" /></> : <path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7z" />}
              </svg>
            </button>
            <button type="button" onClick={openHelp}>Help</button>
          </div>
        </header>

        {many ? (
          <main className={styles.columns}>
            <section className={`${styles.side} ${styles.values}`} data-open={panel === "edit"} aria-label="Your values">
              <div className={styles.valuesHead}>
                <div><h2>Your values</h2><span>One per line</span></div>
                <button type="button" className={`${styles.main} ${styles.phoneOnly}`} onClick={closePanel}>Done</button>
              </div>
              <div className={styles.list}>
                <div>
                  <div aria-hidden="true" className={styles.numbers}>
                    {lines.map((_, i) => <div key={i} data-bad={badLines.has(i)} data-on={line === i}>{i + 1}</div>)}
                  </div>
                  <textarea
                    id="values" aria-label="Your values, one per line" value={list} rows={Math.max(1, list ? list.split("\n").length : lines.length)}
                    onChange={(event) => setList(event.target.value)} onSelect={followCaret} onBlur={() => setLine(null)}
                    placeholder={kind.examples.join("\n")} spellCheck={false} autoCapitalize="off" autoCorrect="off" wrap="off"
                  />
                </div>
              </div>
              <p className={styles.hint}>Every line becomes its own code. You can paste a whole spreadsheet column.</p>
            </section>

            <div className={styles.work}>
              <section className={styles.stage} aria-label="Codes to scan">
                <div className={styles.stageHead}><p>{countText}</p>{fullButton}</div>
                <div ref={stageRef} className={styles.stageScroll}>
                  <CodeGrid {...{ layout, isQr, picked, pick, choosing, line, phone, gridRef, ready }} minHeight={layout.minHeight} />
                </div>
              </section>
              <Settings {...sheetProps}>
                <section className={styles.setting}>
                  <h2>Codes in a row</h2>
                  <Segments label="Codes in a row" choices={rowChoices(isQr, phone).map((n) => ({ name: String(n), on: layout.columns === n, off: n > layout.max, pick: () => setWanted(n) }))} />
                </section>
                {typeSetting}
                <SaveButtons {...{ many, saving, save }} columns={layout.columns} count={picked.size} />
              </Settings>
            </div>
          </main>
        ) : (
          <main className={styles.columns}>
            <section className={`${styles.side} ${styles.one}`} aria-label="Your code">
              {isWifi ? (
                <div className={styles.ask}>
                  <label><span>Network name</span><input id="value" value={wifi.name} placeholder={singleExample} onChange={(event) => setWifi({ ...wifi, name: event.target.value })} spellCheck={false} autoCapitalize="off" autoCorrect="off" /></label>
                  <label><span>Password</span><input value={wifi.password} placeholder="Leave empty if it has none" onChange={(event) => setWifi({ ...wifi, password: event.target.value })} spellCheck={false} autoCapitalize="off" autoCorrect="off" autoComplete="off" /></label>
                </div>
              ) : (
                <div className={styles.ask}>
                  <label><span>{isQr ? "What should it open?" : "What should it say?"}</span>
                    <textarea id="value" value={typed} placeholder={singleExample} onChange={(event) => setTyped(event.target.value)} spellCheck={false} autoCapitalize="off" autoCorrect="off" /></label>
                </div>
              )}
              <Settings {...sheetProps}>
                {typeSetting}
                <section className={styles.setting}>
                  <h2>Size on screen</h2>
                  <Segments label="Size on screen" choices={["Small", "Medium", "Large"].map((name, i) => ({ name, on: size === i, pick: () => setSize(i) }))} />
                </section>
                <SaveButtons {...{ many, saving, save }} />
              </Settings>
            </section>
            <section className={`${styles.work} ${styles.oneStage}`} aria-label="Code to scan">
              <div className={styles.stageHead}><p>{isExample ? "Example" : ""}</p>{fullButton}</div>
              <div ref={oneRef} className={styles.oneCode} data-ready={box.width > 0} aria-live="polite">
                {single.shape && !art.tooSmall
                  ? <><Art code={single} art={art} label={`${isQr ? "QR code" : "Barcode"} for ${single.value}`} /><p>{single.label}</p></>
                  : <p className={styles.oneProblem}>{single.problem?.why || "This is too long to scan at this size. Try a QR code."}</p>}
              </div>
            </section>
          </main>
        )}

        <div className={styles.bottomBar}>
          {many && <button type="button" onClick={() => setPanel("edit")}>Edit list</button>}
          <button type="button" onClick={() => setPanel("options")}>Options</button>
          <button type="button" className={styles.main} onClick={openScan}>Full screen</button>
        </div>
        <HelpDialog ref={helpRef} />
      </div>

      {scanning && <FullScreen {...{ many, isQr, codes, single, wanted, setWanted, phone, countText, picked, pick, choosing, clearPick, closeScan }} />}
      <div className={styles.toast} data-show={Boolean(notice)} data-bad={notice?.bad} role="status">{notice?.text}</div>
      {!many && single.shape && (
        <div className={styles.printPage} aria-hidden="true">
          <svg viewBox={`0 0 ${single.shape.n} ${isQr ? single.shape.n : single.shape.n / 2.6}`} style={{ width: isQr ? "90mm" : `${Math.min(170, single.shape.n * 0.7)}mm` }}>
            <path d={single.shape.d} transform={isQr ? undefined : `scale(1 ${single.shape.n / 26})`} />
          </svg>
          <p>{single.label}</p>
        </div>
      )}
    </>
  );
}
