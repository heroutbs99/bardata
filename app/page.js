import BarcodeGenerator from "./BarcodeGenerator";
import { SITE_NAME, SITE_URL } from "@/lib/site";

const title = "Free Barcode Generator & QR Codes Online | BarData";
const description =
  "Generate barcodes and QR codes free online. Create Code 128, EAN-13 and UPC barcodes, scan them from your screen, and download PNG, SVG or bulk PDF. No sign-up.";

// Keep public-page metadata separate from the private analytics routes.
export const metadata = {
  title,
  description,
  alternates: { canonical: SITE_URL },
  openGraph: {
    title, description, type: "website", url: SITE_URL,
    siteName: SITE_NAME, locale: "en_US",
    images: [{ url: "/og-image.png", width: 1200, height: 630,
      alt: "BarData — QR Code & Barcode Generator by tcfella.com" }],
  },
  twitter: {
    card: "summary_large_image", title, description,
    images: ["/og-image.png"], creator: "@tcfella",
  },
};

export default function HomePage() {
  return <BarcodeGenerator />;
}
