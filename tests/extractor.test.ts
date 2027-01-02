import { describe, expect, it } from "vitest";
import {
  extractTransactionFromEmail,
  isIgnoredStatusNotification,
  normalizeMerchantName,
} from "@/lib/extractor";

describe("Transaction Extraction", () => {
  it("extracts plain-text bank notification", () => {
    const body = `Your Standard Chartered Debit Card no. 53119xxxxxxxx5695 has been used to make the following transaction :
Amount : PKR 3,200.03
Date : 11-12-26
at : Ticket Wala LLP.`;
    const res = extractTransactionFromEmail("Card Transaction Alert", body, "", "alerts@sc.com");
    expect(res).not.toBeNull();
    expect(res?.amount).toBe(3200.03);
    expect(res?.currency).toBe("PKR");
    expect(res?.merchant).toBe("Ticket Wala");
  });

  it("extracts HTML-only receipt with &nbsp;", () => {
    const html = `<div><p>Your funds transfer was successful. Transaction details:</p>
    <table><tr><td>Amount</td><td>PKR&nbsp;1,000</td></tr>
    <tr><td>Receiver Account Title</td><td>KASHIF</td></tr>
    <tr><td>Transaction ID</td><td>2119291683</td></tr></table></div>`;
    const res = extractTransactionFromEmail("HBL Funds Transfer", "", html, "HBL <digital.banking@hbl.com>");
    expect(res).not.toBeNull();
    expect(res?.amount).toBe(1000);
    expect(res?.currency).toBe("PKR");
    expect(res?.transactionReference).toBe("2119291683");
  });

  it("prioritizes Total over Subtotal, Tax, and Discount", () => {
    const body = `Order summary
    Pigeon Anti-Mosquito Patch at Zubaidas x 1
    Subtotal
    Rs.973.75
    Shipping
    Rs.300.00
    Taxes
    Rs.0.00
    Total
    Rs.1,273.75 PKR`;
    const res = extractTransactionFromEmail("Order #1234", body, "", "store@zubaidas.com");
    expect(res).not.toBeNull();
    expect(res?.amount).toBe(1273.75);
    expect(res?.currency).toBe("PKR");
  });

  it("returns null when no identifiable transaction amount exists", () => {
    const res = extractTransactionFromEmail("Your receipt", "Thank you for your order!", "", "shop@example.com");
    expect(res).toBeNull();
  });

  it("normalizes merchant names consistently", () => {
    expect(normalizeMerchantName("CARREFOUR ONLINE")).toBe("Carrefour");
    expect(normalizeMerchantName("Carrefour Pakistan")).toBe("Carrefour");
  });

  it("never uses alerts.pk sender domain as merchant", () => {
    const res = extractTransactionFromEmail(
      "Standard Chartered: Transaction Alert",
      "Your card was charged PKR 550.00.",
      "",
      "alerts.pk@sc.com"
    );
    expect(res).not.toBeNull();
    expect(res?.merchant).toBe("Unknown Merchant");
    expect(res?.uncertainMerchant).toBe(true);
    expect(res?.bankName).toBe("Standard Chartered");
  });

  it("extracts merchant from Standard Chartered POS purchase", () => {
    const res = extractTransactionFromEmail(
      "Standard Chartered: Transaction Alert",
      "POS purchase at Carrefour for PKR 2,500.00",
      "",
      "alerts.pk@sc.com"
    );
    expect(res).not.toBeNull();
    expect(res?.merchant).toBe("Carrefour");
    expect(res?.uncertainMerchant).toBe(false);
  });

  it("extracts Shopify line-item product details for Zubaidas", () => {
    const body = `Order summary
    Pigeon Anti-Mosquito Patch - P26926 at Zubaidas × 1
    Subtotal
    Rs.973.75
    Total
    Rs.1,273.75 PKR`;
    const res = extractTransactionFromEmail("Order #26926", body, "", "store@zubaidas.com");
    expect(res).not.toBeNull();
    expect(res?.merchant).toBe("Zubaidas");
    expect(res?.lineItems).toContain("Pigeon Anti-Mosquito Patch");
  });

  it("normalizes Google KYE Expense Tr London GBR to Google", () => {
    const res = extractTransactionFromEmail(
      "Standard Chartered: Transaction Alert",
      "Amount spent PKR 550.00\nSpend at : Google KYE Expense Tr London GBR.",
      "",
      "alerts.pk@sc.com"
    );
    expect(res).not.toBeNull();
    expect(res?.merchant).toBe("Google");
    expect(res?.originalMerchant).toBe("Google KYE Expense Tr London GBR");
  });

  it("extracts Standard Chartered Raast transfer with masked destination account", () => {
    const body =
      "A transaction of PKR 1,330.00 has been completed on Acc. Number 01-72***02-01 to ****5060 on 11/12/26 through SC Raast Online Banking.";
    const res = extractTransactionFromEmail(
      "Standard Chartered: Transaction Alert",
      body,
      "",
      "alerts.pk@sc.com"
    );
    expect(res).not.toBeNull();
    expect(res?.amount).toBe(1330);
    expect(res?.currency).toBe("PKR");
    expect(res?.merchant).toBe("****5060");
    expect(res?.description).toContain("SC Raast Online Banking");
  });

  it("identifies Ticket Wala order-status notifications as ignored non-transactions", () => {
    expect(
      isIgnoredStatusNotification(
        "Your order 2351598702007508123647 has been received",
        "Thank you for your order.",
        "Ticket Wala"
      )
    ).toBe(true);
    expect(
      isIgnoredStatusNotification(
        "Your order 2351598702994257005413 has been completed",
        "Your order is complete.",
        "Ticket Wala"
      )
    ).toBe(true);
  });

  it("extracts Standard Chartered single-line alert with inline Avail Limit", () => {
    const body = `Dear Client,
Alerts
January 01 2027, 08:32 PM

SCBPL: PKR 2,860.05 have been paid at MCDONALDS RESTAURANT G Karachi PAK using MasterCard Platinum 3000 on 01-01-27. Avail Limit PKR301629.04. For assistance call 111-002-002. Happy shopping!

Don't miss out on the latest Standard Chartered promotions & benefits. Visit www.sc.com/pk to find out more!

Thank you
Standard Chartered Bank (Pakistan) Limited`;
    const res = extractTransactionFromEmail(
      "Standard Chartered: Transaction Alert",
      body,
      "",
      "alerts.pk@sc.com"
    );
    expect(res).not.toBeNull();
    expect(res?.amount).toBe(2860.05);
    expect(res?.currency).toBe("PKR");
    expect(res?.merchant).toBe("McDonald's");
    expect(res?.bankName).toBe("Standard Chartered");
  });

  it("extracts Standard Chartered Raast reversal even with newsletter footer words", () => {
    const body = `Dear SAAD AHMED KHAN, your recent transaction of PKR 250.00 made through SC Raast Online Banking has been reversed. For details, call 111002002.

Unsubscribe from alerts`;
    const res = extractTransactionFromEmail(
      "Standard Chartered: Alert",
      body,
      "",
      "alerts.pk@sc.com"
    );
    expect(res).not.toBeNull();
    expect(res?.amount).toBe(250);
    expect(res?.currency).toBe("PKR");
    expect(res?.merchant).toBe("SC Raast");
    expect(res?.description).toContain("SC Raast Online Banking");
    expect(res?.description).toContain("Reversal");
  });

  it("does not ignore genuine transaction alerts that fail amount parsing", () => {
    expect(
      isIgnoredStatusNotification(
        "Standard Chartered: Transaction Alert",
        "Your card was charged at Carrefour.",
        "alerts.pk@sc.com"
      )
    ).toBe(false);
  });
});
