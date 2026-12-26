import { BucketCategory, CategoryRule, TransactionType } from "./types";

export const SUBCATEGORIES: Record<BucketCategory, string[]> = {
  Needs: [
    "Rent",
    "Groceries",
    "Utilities",
    "Electricity",
    "Internet",
    "Mobile",
    "Fuel",
    "Transport",
    "Education",
    "Healthcare",
    "Household",
    "Loan Installments",
    "Insurance",
    "Essential Services",
  ],
  Wants: [
    "Shopping",
    "Dining Out",
    "Food Delivery",
    "Entertainment",
    "Travel",
    "Subscriptions",
    "Electronics",
    "Personal Care",
    "Lifestyle",
  ],
  Savings: [
    "Mutual Funds",
    "Stocks",
    "Property Investment",
    "Emergency Fund",
    "Savings Deposit",
    "Retirement Savings",
  ],
  Uncategorized: ["Unidentified", "Requires Review"],
};

export const BUILTIN_MERCHANT_RULES: Array<{
  pattern: string;
  transactionType: TransactionType;
  bucket: BucketCategory;
  subCategory: string;
}> = [
  { pattern: "carrefour", transactionType: "EXPENSE", bucket: "Needs", subCategory: "Groceries" },
  { pattern: "imtiaz", transactionType: "EXPENSE", bucket: "Needs", subCategory: "Groceries" },
  { pattern: "naheed", transactionType: "EXPENSE", bucket: "Needs", subCategory: "Groceries" },
  { pattern: "walmart", transactionType: "EXPENSE", bucket: "Needs", subCategory: "Groceries" },
  { pattern: "aldi", transactionType: "EXPENSE", bucket: "Needs", subCategory: "Groceries" },
  { pattern: "k-electric", transactionType: "EXPENSE", bucket: "Needs", subCategory: "Electricity" },
  { pattern: "shell", transactionType: "EXPENSE", bucket: "Needs", subCategory: "Fuel" },
  { pattern: "careem", transactionType: "EXPENSE", bucket: "Needs", subCategory: "Transport" },
  { pattern: "uber eats", transactionType: "EXPENSE", bucket: "Wants", subCategory: "Food Delivery" },
  { pattern: "foodpanda", transactionType: "EXPENSE", bucket: "Wants", subCategory: "Food Delivery" },
  { pattern: "doordash", transactionType: "EXPENSE", bucket: "Wants", subCategory: "Food Delivery" },
  { pattern: "netflix", transactionType: "EXPENSE", bucket: "Wants", subCategory: "Subscriptions" },
  { pattern: "spotify", transactionType: "EXPENSE", bucket: "Wants", subCategory: "Subscriptions" },
  { pattern: "youtube", transactionType: "EXPENSE", bucket: "Wants", subCategory: "Subscriptions" },
  { pattern: "starbucks", transactionType: "EXPENSE", bucket: "Wants", subCategory: "Dining Out" },
  { pattern: "mcdonald", transactionType: "EXPENSE", bucket: "Wants", subCategory: "Dining Out" },
  { pattern: "daraz", transactionType: "EXPENSE", bucket: "Wants", subCategory: "Shopping" },
  { pattern: "amazon", transactionType: "EXPENSE", bucket: "Wants", subCategory: "Shopping" },
  { pattern: "ticket wala", transactionType: "EXPENSE", bucket: "Wants", subCategory: "Entertainment" },
  { pattern: "vanguard", transactionType: "INVESTMENT", bucket: "Savings", subCategory: "Mutual Funds" },
];

export const BUILTIN_KEYWORD_RULES: Array<{
  pattern: string;
  transactionType: TransactionType;
  bucket: BucketCategory;
  subCategory: string;
}> = [
  { pattern: "grocery", transactionType: "EXPENSE", bucket: "Needs", subCategory: "Groceries" },
  { pattern: "supermarket", transactionType: "EXPENSE", bucket: "Needs", subCategory: "Groceries" },
  { pattern: "rent", transactionType: "EXPENSE", bucket: "Needs", subCategory: "Rent" },
  { pattern: "mortgage", transactionType: "EXPENSE", bucket: "Needs", subCategory: "Rent" },
  { pattern: "electric", transactionType: "EXPENSE", bucket: "Needs", subCategory: "Electricity" },
  { pattern: "water bill", transactionType: "EXPENSE", bucket: "Needs", subCategory: "Utilities" },
  { pattern: "internet", transactionType: "EXPENSE", bucket: "Needs", subCategory: "Internet" },
  { pattern: "pharmacy", transactionType: "EXPENSE", bucket: "Needs", subCategory: "Healthcare" },
  { pattern: "hospital", transactionType: "EXPENSE", bucket: "Needs", subCategory: "Healthcare" },
  { pattern: "insurance", transactionType: "EXPENSE", bucket: "Needs", subCategory: "Insurance" },
  { pattern: "fuel", transactionType: "EXPENSE", bucket: "Needs", subCategory: "Fuel" },
  { pattern: "petrol", transactionType: "EXPENSE", bucket: "Needs", subCategory: "Fuel" },
  { pattern: "restaurant", transactionType: "EXPENSE", bucket: "Wants", subCategory: "Dining Out" },
  { pattern: "coffee", transactionType: "EXPENSE", bucket: "Wants", subCategory: "Dining Out" },
  { pattern: "cinema", transactionType: "EXPENSE", bucket: "Wants", subCategory: "Entertainment" },
  { pattern: "movie", transactionType: "EXPENSE", bucket: "Wants", subCategory: "Entertainment" },
  { pattern: "flight", transactionType: "EXPENSE", bucket: "Wants", subCategory: "Travel" },
  { pattern: "hotel", transactionType: "EXPENSE", bucket: "Wants", subCategory: "Travel" },
  { pattern: "mutual fund", transactionType: "INVESTMENT", bucket: "Savings", subCategory: "Mutual Funds" },
  { pattern: "savings deposit", transactionType: "INVESTMENT", bucket: "Savings", subCategory: "Savings Deposit" },
];

export interface ClassificationResult {
  transactionType: TransactionType;
  primaryCategory: BucketCategory;
  subcategory: string;
  confidence: number;
  categorizedBy: "user_rule" | "builtin_rule" | "context" | "ai" | "manual" | "fallback";
  needsReview: boolean;
}

export function detectContextualTransactionType(
  merchant: string,
  description: string,
  userAccounts: string[] = []
): TransactionType | null {
  const haystack = `${merchant} ${description}`.toLowerCase();

  if (/\b(reversal|reversed)\b/.test(haystack)) return "REVERSAL";
  if (/\b(refund|refunded|cashback)\b/.test(haystack)) return "REFUND";
  if (/\b(salary|payroll|dividend|credited\s+to\s+your\s+account)\b/.test(haystack)) {
    return "INCOME";
  }
  if (/\b(mutual\s+fund|stock\s+purchase|investment|etf|s&p\s*500)\b/.test(haystack)) {
    return "INVESTMENT";
  }
  if (/\b(credit\s+card\s+bill\s+payment|card\s+payment\s+received)\b/.test(haystack)) {
    return "TRANSFER";
  }

  // Transfer detection (internal or outgoing)
  const hasTransferWord = /\b(transfer\s+to\s+other\s+bank|funds\s+transfer|internal\s+transfer|ibft|raast|transferred\s+to)\b/.test(
    haystack
  );
  if (hasTransferWord) {
    return "TRANSFER";
  }

  return null;
}

export async function classifyTransaction(
  merchant: string,
  description: string,
  customRules: CategoryRule[] = [],
  userAccounts: string[] = [],
  confidenceThreshold = 0.7,
  lineItems?: string
): Promise<ClassificationResult> {
  const merchantLower = merchant.toLowerCase();
  const haystack = `${merchant} ${description} ${lineItems || ""}`.toLowerCase();

  const activeCustomRules = customRules.filter((r) => r.enabled !== false);

  // 1. User-defined merchant rules
  for (const rule of activeCustomRules.filter((r) => r.type === "merchant")) {
    if (merchantLower.includes(rule.pattern.toLowerCase())) {
      return {
        transactionType: rule.transactionType || "EXPENSE",
        primaryCategory: rule.bucket,
        subcategory: rule.subCategory,
        confidence: 1.0,
        categorizedBy: "user_rule",
        needsReview: false,
      };
    }
  }

  // 2. User-defined keyword rules
  for (const rule of activeCustomRules.filter((r) => r.type === "keyword")) {
    if (haystack.includes(rule.pattern.toLowerCase())) {
      return {
        transactionType: rule.transactionType || "EXPENSE",
        primaryCategory: rule.bucket,
        subcategory: rule.subCategory,
        confidence: 0.95,
        categorizedBy: "user_rule",
        needsReview: false,
      };
    }
  }

  // 3. Contextual transaction-type detection (Refund, Reversal, Income, Transfer)
  const contextualType = detectContextualTransactionType(merchant, description, userAccounts);
  if (contextualType === "REFUND" || contextualType === "REVERSAL") {
    return {
      transactionType: contextualType,
      primaryCategory: "Uncategorized",
      subcategory: "Requires Review",
      confidence: 0.9,
      categorizedBy: "context",
      needsReview: false,
    };
  }
  if (contextualType === "INCOME") {
    return {
      transactionType: "INCOME",
      primaryCategory: "Uncategorized",
      subcategory: "Unidentified",
      confidence: 0.9,
      categorizedBy: "context",
      needsReview: false,
    };
  }
  if (contextualType === "TRANSFER") {
    const matchesOwnAccount = userAccounts.some(
      (acc) => acc.trim().length >= 3 && haystack.includes(acc.trim().toLowerCase())
    );
    const hasSelfHint = /\b(own\s+account|self|sadapay|nayapay|easypaisa)\b/.test(haystack);
    const isKnownOwnership = matchesOwnAccount || hasSelfHint;

    return {
      transactionType: "TRANSFER",
      primaryCategory: "Uncategorized",
      subcategory: isKnownOwnership ? "Internal Transfer" : "Outgoing Transfer",
      confidence: isKnownOwnership ? 0.9 : 0.75,
      categorizedBy: "context",
      needsReview: !isKnownOwnership,
    };
  }

  // 4. Built-in merchant rules
  for (const rule of BUILTIN_MERCHANT_RULES) {
    if (merchantLower.includes(rule.pattern)) {
      return {
        transactionType: rule.transactionType,
        primaryCategory: rule.bucket,
        subcategory: rule.subCategory,
        confidence: 0.92,
        categorizedBy: "builtin_rule",
        needsReview: false,
      };
    }
  }

  // Product-aware rule for Zubaidas: only classify as Needs/Household when product info is available
  if (merchantLower.includes("zubaidas") && lineItems && lineItems.trim().length > 0) {
    return {
      transactionType: "EXPENSE",
      primaryCategory: "Needs",
      subcategory: "Household",
      confidence: 0.9,
      categorizedBy: "builtin_rule",
      needsReview: false,
    };
  }

  // 5. Built-in keyword rules
  for (const rule of BUILTIN_KEYWORD_RULES) {
    if (haystack.includes(rule.pattern)) {
      return {
        transactionType: rule.transactionType,
        primaryCategory: rule.bucket,
        subcategory: rule.subCategory,
        confidence: 0.85,
        categorizedBy: "builtin_rule",
        needsReview: false,
      };
    }
  }

  // 6. Gemini AI fallback (only minimal data sent, strict JSON validation)
  const apiKey = process.env.GEMINI_API_KEY;
  if (apiKey) {
    try {
      const prompt = `Classify this financial transaction.
Merchant: ${merchant}
Description: ${description}
Respond ONLY with valid JSON:
{"transactionType":"INCOME"|"EXPENSE"|"TRANSFER"|"INVESTMENT"|"REFUND"|"REVERSAL"|"UNKNOWN","primaryCategory":"Needs"|"Wants"|"Savings"|"Uncategorized","subcategory":"string","confidence":0.0-1.0,"reasoning":"short string"}`;

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: "application/json" },
          }),
        }
      );

      if (res.ok) {
        const data = await res.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) {
          const parsed = JSON.parse(text);
          const validTypes: TransactionType[] = [
            "INCOME",
            "EXPENSE",
            "TRANSFER",
            "INVESTMENT",
            "REFUND",
            "REVERSAL",
            "UNKNOWN",
          ];
          const validBuckets: BucketCategory[] = ["Needs", "Wants", "Savings", "Uncategorized"];
          const conf = typeof parsed.confidence === "number" ? parsed.confidence : 0.5;

          if (
            validTypes.includes(parsed.transactionType) &&
            validBuckets.includes(parsed.primaryCategory)
          ) {
            return {
              transactionType: parsed.transactionType,
              primaryCategory: parsed.primaryCategory,
              subcategory: typeof parsed.subcategory === "string" ? parsed.subcategory : "Requires Review",
              confidence: conf,
              categorizedBy: "ai",
              needsReview: conf < confidenceThreshold || parsed.primaryCategory === "Uncategorized",
            };
          }
        }
      }
    } catch {
      // Fall through to Uncategorized
    }
  }

  // 7. Uncategorized
  return {
    transactionType: contextualType || "EXPENSE",
    primaryCategory: "Uncategorized",
    subcategory: "Requires Review",
    confidence: 0.3,
    categorizedBy: "fallback",
    needsReview: true,
  };
}
