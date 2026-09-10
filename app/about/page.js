import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Barcode, Info, QrCode, ShieldCheck } from "lucide-react";
import BrandMark from "../BrandMark";
import studio from "../generator.module.css";
import styles from "./about.module.css";
import { SITE_NAME, SITE_URL } from "@/lib/site";

const title = "About BarData | Free Barcodes & QR Codes by tcfella";
const description =
  "Meet Utsab Bhattarai, creator of BarData by tcfella. Learn how this free barcode and QR code generator helps with inventory labels, bulk printing, and sharing links.";

export const metadata = {
  title, description,
  alternates: { canonical: `${SITE_URL}/about` },
  openGraph: {
    title, description, url: `${SITE_URL}/about`, type: "website",
    siteName: SITE_NAME, locale: "en_US",
    images: [{ url: "/og-image.png", width: 1200, height: 630,
      alt: "BarData — QR Code & Barcode Generator by tcfella.com" }],
  },
  twitter: {
    card: "summary_large_image", title, description,
    images: ["/og-image.png"], creator: "@tcfella",
  },
};

const structuredData = [
  {
    "@context": "https://schema.org",
    "@type": "AboutPage",
    "@id": `${SITE_URL}/about#page`,
    url: `${SITE_URL}/about`, name: title, description,
    inLanguage: "en",
    isPartOf: { "@type": "WebSite", name: SITE_NAME, url: SITE_URL },
    about: { "@type": "SoftwareApplication", name: SITE_NAME, url: SITE_URL },
    author: {
      "@type": "Person", "@id": `${SITE_URL}/about#creator`,
      name: "Utsab Bhattarai", url: "https://tcfella.com",
    },
  },
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "BarData", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: "About us", item: `${SITE_URL}/about` },
    ],
  },
];

const formats = [
  ["Code 128 barcodes", "General-purpose labels for SKUs, stock references, and text or numeric identifiers."],
  ["EAN-13 & UPC-A barcodes", "Barcode images for existing retail product numbers. These formats require the correct number of digits and a valid check digit."],
  ["Code 39 barcodes", "Inventory and industrial labels that use supported letters, numbers, and symbols."],
  ["ITF-14 barcodes", "Numeric identifiers for shipping cartons and packaging workflows."],
  ["MSI barcodes", "Numeric labels for inventory systems that use the MSI format."],
];

export default function AboutPage() {
  return (
    <div className={`${studio.studio} ${styles.aboutSite}`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{
        __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
      }} />
      <a href="#about-content" className={studio.skipLink}>Skip to About BarData</a>
      <header className={`${studio.header} ${styles.header}`}>
        <Link className={studio.brand} href="/" aria-label="BarData home"><BrandMark /><span>BarData</span></Link>
        <span className={studio.headerDivider} />
        <span className={studio.productName}>Barcode &amp; QR code studio</span>
        <div className={studio.headerRight}><Link href="/" className={styles.backLink}><ArrowLeft size={16} />Back to generator</Link></div>
      </header>

      <div className={styles.aboutBody}>
        <nav className={`${studio.toolRail} ${styles.sidebar}`} aria-label="Main navigation">
          <span className={studio.railLabel}>CREATE</span>
          <Link href="/" className={studio.aboutLink}><Barcode size={24} strokeWidth={1.6} /><span>Generator</span></Link>
          <div className={studio.railBottom}>
            <Link href="/about" aria-current="page" className={studio.aboutLink}><Info size={20} strokeWidth={1.6} /><span>About us</span></Link>
            <span className={studio.railFree}><span className={studio.railDot} />Always free</span>
          </div>
        </nav>

        <main id="about-content" className={styles.content}>
          <nav className={styles.breadcrumb} aria-label="Breadcrumb"><Link href="/">BarData</Link><span aria-hidden="true">/</span><span>About us</span></nav>
          <section className={styles.intro} aria-labelledby="about-title">
            <p className={styles.eyebrow}>ABOUT BARDATA</p>
            <h1 id="about-title">Barcodes made simple.<br /><span>Useful by design.</span></h1>
            <p className={styles.lead}>BarData is a free online barcode and QR code generator by tcfella. Turn your values into clear, downloadable codes for labels, inventory, printed materials, and everyday sharing.</p>
            <div className={styles.introActions}><Link className={styles.primaryLink} href="/">Create barcodes &amp; QR codes <ArrowUpRight size={17} /></Link><a className={styles.textLink} href="#creator">Meet the creator</a></div>
          </section>

          <nav className={styles.sectionNav} aria-label="On this page"><a href="#purpose">Our purpose</a><a href="#using-bardata">Uses &amp; formats</a><a href="#how-it-works">How it works</a><a href="#creator">Utsab &amp; tcfella</a></nav>

          <section id="purpose" className={styles.section}>
            <div className={styles.sectionLabel}>01 / THE PURPOSE</div>
            <div><h2>A practical tool for a small but important task.</h2><p>Making barcodes should not require a subscription, specialist design software, or an account. BarData brings the essentials into one workspace: enter your content, see the barcode or QR code, adjust its appearance, and download the result.</p><p>It is designed for people organizing stock, preparing labels, building packaging layouts, or adding a scannable link to something they print. The input and preview stay together so you can check your work as you go.</p></div>
          </section>

          <section id="using-bardata" className={styles.section}>
            <div className={styles.sectionLabel}>02 / PUT IT TO WORK</div>
            <div><h2>One generator. Different ways to use it.</h2>
              <div className={styles.useCases}>
                <article><Barcode size={24} aria-hidden="true" /><h3>Barcodes for labels &amp; inventory</h3><p>Make a single barcode for a stock item, or create bulk barcodes from a list of values. Set the sheet columns and include readable values below your barcodes for easier identification.</p></article>
                <article><QrCode size={24} aria-hidden="true" /><h3>QR codes for sharing information</h3><p>Create QR codes for website links, plain text, email, phone numbers, or Wi-Fi details. Use them on printed instructions, signs, business cards, and other materials people can scan.</p></article>
              </div>
              <h3 className={styles.formatHeading}>Supported barcode formats</h3>
              <dl className={styles.formatList}>{formats.map(([name, use]) => <div key={name}><dt>{name}</dt><dd>{use}</dd></div>)}</dl>
              <p className={styles.note}>Generating a barcode image does not assign a retail product number. Use your own valid identifiers and check the requirements of the retailer or inventory system where your barcodes will be used.</p>
            </div>
          </section>

          <section id="how-it-works" className={styles.section}>
            <div className={styles.sectionLabel}>03 / FROM VALUE TO FILE</div>
            <div><h2>How to generate barcodes and QR codes</h2>
              <ol className={styles.steps}>
                <li><h3>Choose your code and enter your data.</h3><p>Select barcode or QR code, then Single code or Bulk sheet. For bulk generation, paste one value per line. The example values let you try the generator before entering your own.</p></li>
                <li><h3>Customize and check the live preview.</h3><p>Adjust the color, size, and quiet margin. For a sheet of codes, choose the number of columns. Keep good contrast and a clear margin around each barcode or QR code.</p></li>
                <li><h3>Download the format you need.</h3><p>Use PNG for an image, SVG for scalable artwork, or PDF for a printable bulk sheet. Single-code downloads support PNG and SVG. Exports include BarData branding on a white sheet.</p></li>
              </ol>
              <p className={styles.note}>Always scan a test copy at the intended print size before producing a batch of labels.</p>
              <div className={styles.privacy}><ShieldCheck size={24} aria-hidden="true" /><div><h3>Your code content stays in your browser.</h3><p>Barcode and QR code generation happens locally on your device. BarData records basic website visits to understand usage, but does not send the values you enter to its analytics service. No account is needed to generate or download codes.</p></div></div>
            </div>
          </section>

          <section id="creator" className={styles.section}>
            <div className={styles.sectionLabel}>04 / BEHIND BARDATA</div>
            <div className={styles.creator}><p className={styles.eyebrow}>UTSAB BHATTARAI / TCFELLA</p><h2>Hi, I’m Utsab.</h2><p>I’m Utsab Bhattarai, the creator of BarData and the person behind tcfella. I built BarData to make a practical task easier: creating barcodes and QR codes without unnecessary steps.</p><p>BarData is a tcfella project, with a focus on straightforward tools people can actually use. This barcode generator is free to use, and its source code is available on GitHub.</p><div className={styles.creatorLinks}><a href="https://tcfella.com" target="_blank" rel="noopener noreferrer">Visit tcfella <ArrowUpRight size={16} /></a><a href="https://github.com/heroutbs99/bardata" target="_blank" rel="noopener noreferrer">BarData on GitHub <ArrowUpRight size={16} /></a></div></div>
          </section>

          <footer className={styles.footer}><span>BarData by tcfella · Free barcodes &amp; QR codes</span><Link href="/">Back to barcode generator <ArrowLeft size={15} /></Link></footer>
        </main>
      </div>
    </div>
  );
}
