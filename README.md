# Doan Ledger

Create, send and track invoices in the browser. Part of the Doan suite, alongside Doan Excelsior (spreadsheets), Doan Docs (documents) and Doan Dome (presentations). Your data stays on your computer: there's no account, no server and no subscription.

It's the first of the Doan small-business tools (invoices, menu board, queue display, booking page) and sets up the shared business profile the others will use.

## What it does

- **Business profile:**
  - name, logo, address, contact details and tax ID
  - currency and number/date style (any currency; US, UK, European and other formats)
  - accent colour, payment instructions and footer
- **Invoices:**
  - automatic numbering (prefix + number)
  - issue and due dates, with one-click payment terms (on receipt, 15, 30 or 60 days)
  - line items with quantity, unit price and per-line tax rate, reorderable
  - a percentage or fixed-amount discount, and notes for the customer
  - changes save as you type
- **Live preview:** the invoice exactly as it will print, beside the form. On narrow screens, Edit and Preview become tabs.
- **PDF download:** a real PDF file, not a screenshot, with your logo and colour. Long invoices continue onto more pages, with the column headings repeated and page numbers. Letter paper for US/Canada locales, A4 elsewhere.
- **Print:** prints just the invoice.
- **Status tracking:** draft → sent → paid (with the payment date). Overdue is worked out automatically from the due date. You can also void, restore, duplicate or delete.
- **Dashboard:** outstanding, overdue and paid-this-month totals, with filters by status and search.
- **Customers:** saved details, how many invoices each has and what they owe, and "new invoice" in one click. A customer can also be saved straight from an invoice.
- **Saved items:** products and services you bill often, added to any invoice in one click.
- **Light and dark themes:** choose Light, Dark or System (follows the computer) in the sidebar or Settings. The choice is remembered on that computer and applied before the page draws, so it never flashes the wrong colours. Invoices always look like white paper.
- **Your data:**
  - backup download and restore (JSON)
  - invoice export to CSV for your accountant
  - erase everything

## Getting started

You need Node.js 20.19 or later.

```bash
npm install
npm run dev        # development server
npm run build      # type-check and build a static site into dist/
npm run preview    # serve the build
npm test           # the money, tax and PDF tests
npm run lint
```

The build is a static site that works from any web server or folder, with no server-side code. Start in **Settings** to add your business details.

## How the money works

All amounts are stored as **whole minor units** (cents, pence; or yen, which have none), never as floating-point numbers, so totals can't drift by a penny. The rules, tested in `src/lib/invoice.test.ts`:

- **Line amounts:** each line is quantity × unit price, rounded to the cent, half away from zero.
- **Discount:**
  - It comes off the subtotal: a percentage, or a fixed amount capped at the subtotal.
  - It's shared across lines in proportion to their size, so **tax is never charged on money that was discounted away**.
  - Any rounding remainder goes to the largest line, so the discount is always exact.
- **Tax:**
  - It's worked out **once per tax rate** on the discounted amounts, not per line, to avoid rounding drift on long invoices.
  - The invoice shows each rate with the amount it applied to.
- **Input:** money fields accept what people type: "1,250", "$12.50", "12,50" (European style) or "1.234,56".

## Your data

Everything is stored in the browser's built-in database (IndexedDB) on this computer, and nothing is sent anywhere. That means:

- **Back up regularly** (**Settings → Download backup**), and before clearing browser data or changing computers.
- **Each computer and browser has its own data.** Restore a backup to move it.
- **Private or incognito windows** may not keep data after they close.

Invoices keep a **copy** of the customer's details from when they were made, so editing or deleting a customer never changes past invoices.

## Project structure

```
src/
├── main.tsx, App.tsx          Start-up and page routing (hash-based, so it works from any folder)
├── styles.css                 App styles, the paper look, light and dark themes, phone layout and print styles
├── lib/
│   ├── types.ts               The data model
│   ├── money.ts               Minor units, rounding, parsing and formatting money
│   ├── invoice.ts             Totals, discounts, tax, dates, status, numbering
│   ├── format.ts              Dates, percentages, paper size by locale
│   ├── pdf.ts                 Builds the PDF (pdf-lib, loaded only when needed)
│   ├── db.ts                  The IndexedDB wrapper
│   ├── store.ts               The app's data and every change to it
│   ├── backup.ts              Backup, restore and CSV export
│   ├── theme.ts               Light, dark or system theme, remembered on this computer
│   └── *.test.ts              Tests
├── components/
│   ├── InvoiceDocument.tsx    The invoice on paper (preview and print)
│   └── ui.tsx                 Fields, money input, status badges
└── pages/                     Invoices list, invoice editor, customers, items, settings
public/fonts/                  Source Sans 3 (SIL Open Font License), trimmed to Latin scripts and currency symbols
```

## Notes

- **PDF engine:** pdf-lib and its font support (about 330 KB compressed) load only the first time someone downloads a PDF. The app itself is about 90 KB compressed.
- **PDF font coverage:** Latin-script languages (English, Spanish, French, German, Nordic, Polish, Vietnamese and others) and common currency symbols. Other scripts would need another font added.
- **Renamed from Invoice Maker:** data saved under the old name is moved to Doan Ledger automatically the first time it opens, and old backup files still restore.
- **Install note:** `.npmrc` sets `legacy-peer-deps`, which avoids an npm resolver bug with this dependency set.

## Next steps

Ideas for later versions:
- Payment links (e.g. Stripe), automatic reminders for overdue invoices, and emailing invoices directly. These need a small server, shared with the booking page.
- Quotes that convert into invoices.
- Recurring invoices.
- Reports by customer and by month.

## Code style

- Every function is a `const` arrow function, with no classes (ESLint enforces this).
- TypeScript strict mode.
- No `useMemo`, `useCallback` or `React.memo`: the React Compiler handles memoization.

## Licensing

React, Vite and TypeScript are MIT; pdf-lib and @pdf-lib/fontkit are MIT; Source Sans 3 is under the SIL Open Font License (see `public/fonts/LICENSE.md`). Choose a license for your own code.
