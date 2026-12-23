# BarData

BarData is a client-side QR code and barcode generator built with Next.js. It supports single codes and bulk QR or barcode sheets with PNG, SVG, and PDF exports.

## Live Demo

[www.bardata.app](https://www.bardata.app)

## Features

- Generate QR codes for URLs, text, email, phone numbers, and Wi-Fi
- Four modes: one barcode, many barcodes, one QR code, many QR codes
- One value per line for many codes, with bad lines marked and explained
- Select codes with click, Ctrl/Cmd + click or Shift + click to highlight them or save only those
- Full screen view for scanning codes straight from a laptop or phone screen
- Export single codes and bulk sheets as PNG or SVG
- Export bulk sheets as PDF, or print a single code
- Large PNG sheets are split into several images in a ZIP file
- Light and dark mode, following the system until you choose one
- Responsive layout for desktop and mobile
- Client-side generation with no backend required

## Supported Barcode Formats

| Format | Best For | Example |
|---|---|---|
| CODE128 | General text, SKUs, inventory codes | `SKU-1001` |
| CODE39 | Basic inventory and industrial labels | `ABC-123` |
| EAN-13 | Retail product codes | `5901234123457` |
| UPC-A | North American retail product codes | `123456789012` |
| ITF-14 | Shipping cartons and packaging | `10012345678902` |
| MSI | Numeric inventory systems | `1234567890` |

> Some barcode formats require specific numeric lengths. If unsure, use CODE128 for general-purpose text and SKU values.

## Tech Stack

- Next.js
- React
- Tailwind CSS
- shadcn/ui
- Lucide React
- QRCode
- JsBarcode
- jsPDF
- Vercel

## Local Development

Requirements: Node.js 20 or newer and npm.

Clone the repository:

```bash
git clone https://github.com/heroutbs99/bardata.git
cd bardata
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Production Build

```bash
npm run build
npm start
```

## Available Scripts

- `npm run dev` starts the local development server.
- `npm run build` creates an optimized production build.
- `npm start` serves the production build.
- `npm run lint` checks the project with ESLint.

## Privacy

Code generation and export happen entirely in the browser. No account is required, and the values you enter are never sent to a server.

The live site records basic page visits with [PostHog](https://posthog.com) to understand usage. Session recording and automatic event capture are turned off, and code content is not included. Analytics stay off in local development unless you set the PostHog environment variables.
