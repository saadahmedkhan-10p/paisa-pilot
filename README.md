# PaisaPilot

**Your money. Your direction.** — Smart, local-first personal finance that catches the email transactions other apps miss.

Most paid expense trackers rely on fragile bank aggregators or shallow email parsers—so they miss **nested, forwarded, and threaded email receipts**. **PaisaPilot** connects directly to your Gmail via IMAP, extracts transactions from complex email bodies, handles multiple currencies (`PKR`, `USD`, `EUR`, `AED`, etc.), nets out refunds, and organizes your spending into **Needs**, **Wants**, **Savings**, and **Uncategorized**.

---

## Why PaisaPilot?

- **Catches Nested & Complex Email Receipts**: Parses nested/HTML/text email bodies and prioritizes final totals (`Grand Total`, `Total Amount`, `Amount Paid`, `Transaction Amount`) while ignoring subtotals, taxes, discounts, balances, and credit limits.
- **Multi-Currency First**: Built for people spending across currencies (`PKR`, `Rs.`, `USD`, `$`, `EUR`, `€`, `AED`, etc.) with per-currency dashboards and merchant normalization.
- **Clean Accounting**: Separates `EXPENSE`, `INCOME`, `TRANSFER`, `INVESTMENT`, `REFUND`, and `REVERSAL` so internal transfers never inflate your expenses and refunds link back cleanly.
- **50/30/20 + Budgets & Alerts**: Visualizes Needs / Wants / Savings, tracks category & overall budgets, and flags high merchant concentration.
- **Recurring Bills & Surplus Forecast**: Detects recurring commitments and projects upcoming cashflow.
- **Review Queue & 1-Click Rules**: Review uncertain extractions or possible duplicates and save reusable merchant rules in one click.
- **100% Private & Local-First**: Your credentials and transaction data (`data/expenses.json`) stay on your own machine—never shared with third-party data aggregators.

---

## Quick Start (Run Your Own Instance)

Each user connects **their own** Gmail App Password and sets **their own** Lock Code (PIN) in `.env.local` (which is gitignored and never committed).

### 1. Clone & Install
```bash
git clone https://github.com/saadahmedkhan-10p/paisa-pilot.git
cd paisa-pilot
npm install
```

### 2. Configure Your Credentials & Lock Code
Copy the example environment file:
```bash
cp .env.example .env.local
```

Edit `.env.local` with your own values:
```env
# 1. Your Gmail + Google App Password (NOT your regular Gmail password)
# Create one at: https://myaccount.google.com/apppasswords (requires 2-Step Verification)
GMAIL_USER=your-email@gmail.com
GMAIL_APP_PASSWORD=xxxx-xxxx-xxxx-xxxx

# 2. Your Lock Code (PIN) & a random session secret (both required)
APP_ACCESS_PIN=123456
APP_SESSION_SECRET=replace-with-a-long-random-string
APP_SESSION_TTL_SECONDS=86400

# 3. Optional: Gemini API Key for AI fallback when rules don't match
GEMINI_API_KEY=
```

### 3. Run PaisaPilot
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000), enter the `APP_ACCESS_PIN` you set in `.env.local`, and click **Sync Gmail**.

---

## Commands
- `npm run dev` — Start development server
- `npm test` — Run Vitest unit tests
- `npm run typecheck` — Run TypeScript type checking
- `npm run build` — Build for production

## Known Limitations
- **Single-User Local Setup**: Designed as a personal/self-hosted app; each user runs their own instance with their own `.env.local` credentials.
- **PDF Attachments**: PDF receipt attachment parsing is not implemented yet (email body/HTML parsing only).
