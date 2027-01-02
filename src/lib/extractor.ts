export interface ExtractedTransaction {
  amount: number;
  currency: string;
  merchant: string;
  originalMerchant: string;
  bankName?: string;
  description: string;
  lineItems?: string;
  transactionReference?: string;
  accountIdentifier?: string;
  merchantConfidence: number;
  uncertainAmount: boolean;
  uncertainMerchant: boolean;
}

const EXPENSE_SIGNALS = [
  "receipt",
  "invoice",
  "payment",
  "transaction",
  "charged",
  "debited",
  "credited",
  "purchase",
  "order",
  "spent",
  "paid",
  "transfer",
  "funds transfer",
  "refund",
  "reversal",
  "reversed",
  "salary",
  "dividend",
  "mutual fund",
];

const CURRENCY_MAP: Record<string, string> = {
  $: "USD",
  "€": "EUR",
  "£": "GBP",
  RS: "PKR",
  "RS.": "PKR",
};

const MERCHANT_NORMALIZATIONS: Array<[RegExp, string]> = [
  [/\bcarrefour\b/i, "Carrefour"],
  [/\bimtiaz\b/i, "Imtiaz"],
  [/\bnaheed\b/i, "Naheed"],
  [/\bdaraz\b/i, "Daraz"],
  [/\bfood\s*panda\b/i, "Foodpanda"],
  [/\bcareem\b/i, "Careem"],
  [/\bshell\b/i, "Shell"],
  [/\bk-?electric\b/i, "K-Electric"],
  [/\bnetflix\b/i, "Netflix"],
  [/\bamazon\b/i, "Amazon"],
  [/\buber\s*eats\b/i, "Uber Eats"],
  [/\buber\b/i, "Uber"],
  [/\bstarbucks\b/i, "Starbucks"],
  [/\bspotify\b/i, "Spotify"],
  [/\byoutube\b/i, "YouTube"],
  [/\bzubaidas\b/i, "Zubaidas"],
  [/\bgoogle\b/i, "Google"],
  [/\bmcdonald'?s?\b/i, "McDonald's"],
];

export function cleanHtmlToText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<\/(p|div|tr|li|h[1-6]|br)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function stripQuotedReplies(text: string): string {
  const lines = text.split(/\r?\n/);
  const kept: string[] = [];
  for (const line of lines) {
    if (/^On .+ wrote:$/i.test(line.trim())) break;
    if (line.trim().startsWith(">")) continue;
    kept.push(line);
  }
  return kept.join("\n").trim();
}

function parseNumberString(raw: string): number {
  let cleaned = raw.replace(/\/-$/, "").trim();
  // Handle European format 1.500,50 vs standard 1,500.50
  if (/^\d{1,3}(?:\.\d{3})+,\d{1,2}$/.test(cleaned)) {
    cleaned = cleaned.replace(/\./g, "").replace(",", ".");
  } else {
    cleaned = cleaned.replace(/,/g, "");
  }
  return parseFloat(cleaned);
}

const AMOUNT_PATTERN =
  "(?:(USD|EUR|GBP|PKR|INR|AED|CAD|AUD|\\$|€|£|Rs\\.?)\\s*([\\d,]+(?:\\.\\d{1,2})?(?:\\/-)?|[\\d.]+,\\d{1,2}))|(?:([\\d,]+(?:\\.\\d{1,2})?(?:\\/-)?|[\\d.]+,\\d{1,2})\\s*(USD|EUR|GBP|PKR|INR|AED|CAD|AUD))";

const PRIORITY_LABELS = [
  "grand\\s+total",
  "total\\s+amount",
  "amount\\s+paid",
  "transaction\\s+amount",
  "paid\\s+amount",
  "amount\\s+spent",
  "(?<!tax\\s)(?<!discount\\s)\\bamount\\b",
  "(?<!sub)\\btotal\\b",
];

function extractAmountAndCurrency(text: string): {
  amount: number;
  currency: string;
  uncertainAmount: boolean;
} | null {
  // 1. Try prioritized labels in order
  for (const label of PRIORITY_LABELS) {
    const regex = new RegExp(
      `(?:${label})\\s*[:\\-]?\\s*(?:${AMOUNT_PATTERN})`,
      "i"
    );
    const match = text.match(regex);
    if (match) {
      const rawCur = (match[1] || match[4] || "$").toUpperCase();
      const rawNum = match[2] || match[3] || "0";
      const amount = parseNumberString(rawNum);
      if (!isNaN(amount) && amount > 0) {
        return {
          amount,
          currency: CURRENCY_MAP[rawCur] || rawCur,
          uncertainAmount: false,
        };
      }
    }
  }

  // 2. Fallback: strip inline limit/balance phrases and filter out non-transaction lines
  const filteredLines = text
    .split(/\r?\n/)
    .map((line) =>
      line.replace(
        new RegExp(
          `\\b(?:avail(?:able)?\\s*limit|credit\\s*limit|card\\s*limit|available\\s*balance|closing\\s*balance|current\\s*balance)\\s*[:\\-]?\\s*(?:${AMOUNT_PATTERN})`,
          "gi"
        ),
        ""
      )
    )
    .filter(
      (line) =>
        !/\b(subtotal|tax|discount|avail(?:able)?\s*limit|credit\s*limit|card\s*limit|balance|reference|transaction\s*id|phone|card\s*no|fdic|per\s*depositor|up\s+to\s+\$[\d,]+)\b/i.test(
          line
        )
    )
    .join("\n");

  const globalRegex = new RegExp(AMOUNT_PATTERN, "gi");
  const matches = [...filteredLines.matchAll(globalRegex)];
  if (matches.length === 0) return null;

  const first = matches[0];
  const rawCur = (first[1] || first[4] || "$").toUpperCase();
  const rawNum = first[2] || first[3] || "0";
  const amount = parseNumberString(rawNum);
  if (isNaN(amount) || amount <= 0) return null;

  return {
    amount,
    currency: CURRENCY_MAP[rawCur] || rawCur,
    uncertainAmount: matches.length > 1,
  };
}

export function normalizeMerchantName(raw: string): string {
  const cleaned = raw
    .replace(/\b(online|pakistan|pk|pvt|ltd|llp|inc|llc)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();

  for (const [pattern, canonical] of MERCHANT_NORMALIZATIONS) {
    if (pattern.test(raw)) return canonical;
  }

  return cleaned || raw.trim();
}

function detectBankName(subject: string, body: string, from: string): string | undefined {
  const haystack = `${subject}\n${body}\n${from}`.toLowerCase();
  if (/standard\s+chartered|\bscb\b|alerts\.pk/i.test(haystack)) return "Standard Chartered";
  if (/\bhbl\b|habib\s+bank|digital\.banking@hbl/i.test(haystack)) return "HBL";
  if (/\bubl\b/i.test(haystack)) return "UBL";
  if (/\bmeezan\b/i.test(haystack)) return "Meezan Bank";
  if (/\bsadapay\b/i.test(haystack)) return "SadaPay";
  if (/\bnayapay\b/i.test(haystack)) return "NayaPay";
  return undefined;
}

function extractMerchant(subject: string, body: string, from: string): {
  merchant: string;
  originalMerchant: string;
  merchantConfidence: number;
  uncertainMerchant: boolean;
} {
  const combined = `${subject}\n${body}`;

  const bodyPatterns = [
    /(?:spend\s+at|spent\s+at|purchase\s+at|pos\s+purchase\s+at|at)\s*[:\-]\s*([^\n\r.]{2,60})/i,
    /(?:paid\s+at|charged\s+at|spent\s+at|pos\s+purchase\s+at|online\s+purchase\s+at|purchase\s+at)\s+([A-Za-z0-9 &'-]{2,60}?)(?=\s+(?:using|on|via|for|with|avail(?:able)?\s*limit)\b|[.\n\r]|$)/i,
    /(?:pos\s+purchase\s+at|online\s+purchase\s+at|purchase\s+at)\s+([A-Za-z0-9 &'-]{2,40})/i,
    /merchant(?:\s+name)?\s*[:\-]\s*([^\n\r]{2,60})/i,
    /(?:receiver\s+account\s+title|beneficiary(?:\s+name)?)\s*[:\-\t]+\s*([^\n\r]{2,60})/i,
    /order\s+summary[\s\S]{0,60}?\bat\s+([A-Za-z0-9 &'-]{2,40})/i,
    /\bto\s+(\*{2,}\d{2,6})\b/i,
    /(?:made\s+through|through)\s+(SC\s+Raast)(?:\s+Online\s+Banking)?/i,
  ];

  for (const pattern of bodyPatterns) {
    const m = combined.match(pattern);
    if (m && m[1]) {
      const original = m[1].replace(/\s*avail\s*limit.*/i, "").trim();
      if (original.length >= 2) {
        const normalized = normalizeMerchantName(original);
        const matchedKnown = MERCHANT_NORMALIZATIONS.some(([re]) => re.test(original));
        return {
          merchant: normalized,
          originalMerchant: original,
          merchantConfidence: matchedKnown ? 0.92 : 0.8,
          uncertainMerchant: false,
        };
      }
    }
  }

  // Fallback to From header ONLY if it's not a bank/notification domain
  const fromMatch = from.match(/^"?([^"<]+)"?\s*</);
  const fromName = (fromMatch ? fromMatch[1] : from.split("@")[0] || "").trim();
  const isBankOrGenericSender =
    !fromName ||
    /^(no-?reply|info|alerts?(?:\.pk)?|notifications?|digital\s*banking|standard\s*chartered|hbl|ubl|scb|meezan)$/i.test(
      fromName
    );

  if (isBankOrGenericSender) {
    return {
      merchant: "Unknown Merchant",
      originalMerchant: "Unknown Merchant",
      merchantConfidence: 0.3,
      uncertainMerchant: true,
    };
  }

  return {
    merchant: normalizeMerchantName(fromName),
    originalMerchant: fromName,
    merchantConfidence: 0.65,
    uncertainMerchant: false,
  };
}

function extractTransactionReference(text: string): string | undefined {
  const m = text.match(
    /(?:transaction\s*id|ref(?:erence)?(?:\s*no\.?|\s*#)?|order\s*#)\s*[:\-\t#]*\s*([A-Z0-9-]{4,32})/i
  );
  return m ? m[1].trim() : undefined;
}

function extractAccountIdentifier(text: string): string | undefined {
  const m = text.match(
    /(?:card\s*(?:no\.?|number)?|acc(?:ount)?\.?\s*no\.?(?:\/iban)?)\s*[:\-\t]*\s*([*\dXx]{4,20})/i
  );
  return m ? m[1].trim() : undefined;
}

function extractLineItems(body: string): string | undefined {
  const orderSummaryMatch = body.match(/order\s+summary\s*\n+([^\n\r]{3,120})/i);
  if (orderSummaryMatch && orderSummaryMatch[1]) {
    return orderSummaryMatch[1].trim();
  }
  return undefined;
}

export function isIgnoredStatusNotification(
  subject: string,
  body: string,
  _from: string
): boolean {
  const combined = `${subject}\n${body}`;
  const hasAmount = new RegExp(AMOUNT_PATTERN, "i").test(combined);
  if (hasAmount) return false;

  return /\byour\s+order\s+[a-z0-9-]+\s+has\s+been\s+(received|confirmed|completed|dispatched)\b/i.test(
    combined
  );
}

export function extractTransactionFromEmail(
  subject: string,
  plainText: string,
  htmlText: string,
  from: string
): ExtractedTransaction | null {
  const rawBody = plainText.trim() || cleanHtmlToText(htmlText);
  const body = stripQuotedReplies(rawBody);
  const combined = `${subject}\n${body}`;
  const lower = combined.toLowerCase();

  const hasSignal = EXPENSE_SIGNALS.some((kw) => lower.includes(kw));
  if (!hasSignal) return null;

  // Skip marketing/newsletter emails unless the subject or body clearly indicates a transaction/reversal
  const isNewsletter =
    /\b(unsubscribe|newsletter|min\s+read|view\s+in\s+browser)\b/i.test(lower);
  const subjectHasTxSignal =
    /\b(receipt|invoice|transaction|payment|debited|credited|charged|order\s+#|revers(?:ed|al)|refund(?:ed)?|raast)\b/i.test(
      subject
    );
  const bodyHasStrongBankTxSignal =
    /\b(has\s+been\s+reversed|has\s+been\s+refunded|have\s+been\s+paid|has\s+been\s+completed|debited\s+from|credited\s+to|sc\s+raast\s+online\s+banking)\b/i.test(
      lower
    );
  if (isNewsletter && !subjectHasTxSignal && !bodyHasStrongBankTxSignal) return null;

  const amountInfo = extractAmountAndCurrency(combined);
  if (!amountInfo) return null;

  const merchantInfo = extractMerchant(subject, body, from);
  const bankName = detectBankName(subject, body, from);
  const lineItems = extractLineItems(body);
  const transactionReference = extractTransactionReference(combined);
  const accountIdentifier = extractAccountIdentifier(combined);

  const isRaastTransfer = /\bsc\s+raast\s+online\s+banking\b|\braast\b/i.test(combined);
  const isReversal = /\b(?:reversed|reversal)\b/i.test(combined);
  const isRefund = /\b(?:refunded|refund)\b/i.test(combined);

  const descParts: string[] = [subject || `${merchantInfo.merchant} transaction`];
  if (isRaastTransfer && !/raast/i.test(subject)) {
    descParts.push("SC Raast Online Banking");
  }
  if (isReversal && !/revers/i.test(subject)) {
    descParts.push("Reversal");
  } else if (isRefund && !/refund/i.test(subject)) {
    descParts.push("Refund");
  }
  const description = descParts.join(" | ").slice(0, 140);

  return {
    amount: amountInfo.amount,
    currency: amountInfo.currency,
    merchant: merchantInfo.merchant,
    originalMerchant: merchantInfo.originalMerchant,
    bankName,
    description,
    lineItems,
    transactionReference,
    accountIdentifier,
    merchantConfidence: merchantInfo.merchantConfidence,
    uncertainAmount: amountInfo.uncertainAmount,
    uncertainMerchant: merchantInfo.uncertainMerchant,
  };
}
