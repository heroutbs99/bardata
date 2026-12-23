import Link from "next/link";
import styles from "./generator.module.css";

export default function HelpDialog({ ref }) {
  const close = () => ref.current?.close();
  return (
    <dialog ref={ref} className={styles.help} aria-labelledby="help-title" onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
      <div>
        <div className={styles.helpHead}><h2 id="help-title">Help</h2><button type="button" className={styles.main} onClick={close}>Done</button></div>

        <h3>Scan from your screen</h3>
        <p>Press Full screen, then point your scanner at a code. If it won’t read, turn up your screen brightness.</p>

        <h3>Select the codes you need</h3>
        <p>Selecting fades the other codes, so they’re out of the way when you scan.</p>
        <ul>
          <li><strong>Click a code</strong> to select just that one.</li>
          <li><strong>Ctrl + click</strong> to add or remove codes one at a time, in any order. On a Mac, Cmd + click works too.</li>
          <li><strong>Shift + click</strong> to select everything between two codes: along a row, down a column, or a whole block.</li>
          <li><strong>Ctrl + A</strong>, or Cmd + A on a Mac, to select them all.</li>
          <li><strong>Click a blank area</strong> or press Esc to clear the selection.</li>
        </ul>
        <p>While codes are selected, PNG, SVG and PDF save only those.</p>

        <h3>Make many at once</h3>
        <p>Choose Multiple and put one value on each line, or paste a column from a spreadsheet. Every line becomes its own code. Lines with a problem are marked in red. They can’t be selected, and they’re left out when you save.</p>

        <h3>Save or print</h3>
        <p>PNG is an image. SVG stays sharp at any size. PDF is a set of A4 pages, ready for your printer. Scan a test copy before you print a full batch.</p>

        <details>
          <summary>Which barcode type should I use?</summary>
          <p>Code 128 works for most labels, SKUs and stock numbers. Use EAN-13 or UPC-A for retail product numbers you already own, Code 39 for older inventory systems, ITF-14 for shipping cartons, and MSI for shelf labels that only use digits.</p>
        </details>
        <details>
          <summary>What can a QR code hold?</summary>
          <p>A link, plain text, an email address, a phone number, or a Wi-Fi login. For links, include https:// so every phone opens them.</p>
        </details>
        <details>
          <summary>Where does my data go?</summary>
          <p>Nowhere. Your codes are made in your browser, and what you type is never sent to a server. BarData counts page visits, but not what you type. You don’t need an account.</p>
        </details>

        <p className={styles.helpFoot}><Link href="/about">About BarData</Link><a href="https://tcfella.com" target="_blank" rel="noopener noreferrer">Made by tcfella</a></p>
      </div>
    </dialog>
  );
}
