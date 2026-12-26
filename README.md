# PaisaPilot

**Your money. Your direction.** — Smart personal finance management.

PaisaPilot connects to Gmail via IMAP, extracts financial transactions, detects duplicates/refunds/transfers, tracks monthly budgets & surplus, and categorizes spending into **Needs**, **Wants**, **Savings**, and **Uncategorized**.

## Features
- **Accurate Transaction Extraction**: Prioritizes `Grand Total`, `Total Amount`, `Amount Paid`, `Transaction Amount`, `Paid Amount`, `Amount`, and `Total` while ignoring subtotals, taxes, discounts, balances, and limits. Supports multi-currency formats (`PKR`, `Rs.`, `USD`, `$`, `EUR`, `€`, `AED`, etc.) and merchant normalization.
- **Transaction Classification**: Separates `transactionType` (`INCOME`, `EXPENSE`, `TRANSFER`, `INVESTMENT`, `REFUND`, `REVERSAL`, `UNKNOWN`) from `primaryCategory` (`Needs`, `Wants`, `Savings`, `Uncategorized`) and `subcategory`, using a 7-step hierarchy with optional Gemini AI fallback.
- **Duplicate Detection**: Confidence-based detection (`UNIQUE`, `POSSIBLE_DUPLICATE`, `CONFIRMED_DUPLICATE`) using `messageId`, `transactionReference`, merchant, amount, currency, and date.
- **Refund & Transfer Handling**: Links refunds/reversals to original transactions and excludes internal transfers from income/expense totals.
- **Review Queue & Rule Learning**: Dedicated review queue for uncertain extractions, possible duplicates, and uncategorized items, plus one-click reusable merchant rule creation.
- **Reliable Storage & Sync**: Versioned `data/expenses.json` with automatic v1→v2 migration, backups, atomic writes, incremental Gmail sync, and concurrent sync locking.

## Environment Variables (`.env.local`)
```env
GMAIL_USER=your-email@gmail.com
GMAIL_APP_PASSWORD=xxxx-xxxx-xxxx-xxxx
GEMINI_API_KEY=
```

## Commands
- `npm run dev` — Start development server
- `npm test` — Run Vitest unit tests
- `npm run typecheck` — Run TypeScript type checking
- `npm run build` — Build for production

## Known Limitations
- **Authentication**: Local single-user app without login/session authentication on API routes.
- **PDF Attachments**: PDF receipt attachment parsing is not implemented in Phase 1 (email body/HTML parsing only).
