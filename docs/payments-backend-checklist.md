# Transfer payments: backend setup checklist

Use this to check the backend before turning on automatic transfer confirmation.

Flow being checked: the customer opens the public tracking page, copies the account details,
pays from their bank app (OPay, Moniepoint, any bank), the backend receives the provider's
notification, verifies it, marks the bill paid, and the tracking page and dashboard update in
real time.

Facts marked **(docs)** come from the provider documentation listed at the end, read on
2026-12-07. Facts marked **(verify)** were unclear or contradictory in the docs and must be
confirmed with a sandbox transaction or provider support before going live.

---

## 1. Pick the account model

- [ ] **Per-order account (recommended).** Each order gets its own account number, so the
      account identifies the order.
  - OPay: a bank-transfer payment returns a per-order `transferAccountNumber` +
    `transferBankName` with an expiry (`expireAt`, minutes, default 30). **(docs)**
  - Monnify: use **Invoices** (one-time account per invoice). **(verify** expiry and amount
    rules: the invoice pages could not be read.)
- [ ] **Fixed account per branch (not recommended).** A Monnify reserved account per branch.
      The backend must then guess which order a transfer belongs to (same amounts, missing
      narration). If used, define the matching rule and the "unmatched transfer" handling (§6).
- [ ] The decision is recorded per provider in branch settings so the dashboard can show the
      right setup fields.

## 2. Credentials (stored per branch, never returned to the browser)

| Provider | Needed | Notes |
|---|---|---|
| Monnify | Client secret, environment (sandbox / live) | The client secret is also the webhook signing key. **(docs)** API key and contract code are also needed to create invoices. **(verify)** |
| OPay | Merchant ID, public key, private key, environment | Private key signs requests and callbacks. **(docs)** |
| Moniepoint ERP (terminal push) | Client ID, client secret, environment | Only for pushing bills to POS terminals; not part of the transfer flow. |

- [ ] Secrets are encrypted at rest.
- [ ] `GET /branches/:id` (and any other read) **never** returns a secret. It returns only a
      flag per provider, e.g. `payment_providers.opay.private_key_set: true`.
- [ ] `PATCH /branches/:id/settings` treats a missing secret field as "unchanged" and an
      explicit empty value as "remove". Saving other settings must not wipe secrets.
- [ ] Only owners (and managers, if you allow it) can change payment settings, **enforced on
      the server**, not only hidden in the UI.
- [ ] Every change to account details or credentials is written to the audit log
      (who, when, old → new, with secrets masked) and the owner is notified.

## 3. Creating the payment for an order

- [ ] When a bill or takeaway order needs payment, the backend creates the provider payment
      and stores: provider, provider reference, our `reference`, account number, bank name,
      amount (kobo), expiry.
- [ ] OPay: `POST /api/v1/international/payment/create` with `payMethod: BankTransfer`, a unique
      `reference`, `amount.total` (cent unit = kobo), `product.name`, optional `callbackUrl`
      and `expireAt`. Response gives `nextAction.transferAccountNumber`, `transferBankName`,
      `expiredTimestamp`. **(docs)**
- [ ] Our `reference` is unique per attempt; re-creating after expiry uses a new reference.
- [ ] An expired, unpaid payment is closed, and a new one can be issued from the tracking page.

## 4. Webhook endpoints

- [ ] One endpoint per provider, e.g. `POST /api/v1/webhooks/monnify` and
      `POST /api/v1/webhooks/opay`, reachable over HTTPS from the internet.
- [ ] The URL to paste into each provider's dashboard is exposed to the dashboard (read-only)
      so the setup screen can show it with a Copy button.
- [ ] Endpoints are excluded from JWT auth and from CORS restrictions, but nothing else is
      public on that route.

### 4.1 Monnify verification

- [ ] Read header `monnify-signature`. **(docs)**
- [ ] Compute HMAC-SHA512 of the request body with the client secret and compare in constant
      time. **(docs)** Use the **raw body bytes** as received. **(verify:** the docs say "the
      whole body as a string" but don't state raw vs re-serialised.)
- [ ] The payload also carries `transactionHash`; confirm with a sandbox call which one
      Monnify expects you to check. **(verify)**
- [ ] Optional extra: allow only Monnify's notification IPs. A support article lists
      `35.242.133.146`. **(verify** with Monnify support.)

### 4.2 OPay verification

- [ ] The signature is the **body field `sha512`**, not a header. **(docs)**
- [ ] It is an HMAC over this constructed string, not the raw body **(docs)**:
      `{Amount:"%s",Currency:"%s",Reference:"%s",Refunded:%s,Status:"%s",Timestamp:"%s",Token:"%s",TransactionID:"%s"}`
      with `Refunded` as `t` / `f` and an empty string when `token` is null.
- [ ] Key: the OPay private key. **(docs)**
- [ ] Algorithm: the docs say **HMAC-SHA3-512** while the field is named `sha512`.
      **(verify** against a real sandbox callback before going live.)
- [ ] OPay says to accept callbacks only from their IPs but does not list them. **(verify)**

### 4.3 Both providers

- [ ] Reject (401/400, no state change) any request whose signature fails. Log it.
- [ ] Return HTTP 200 quickly once the event is stored. OPay retries non-2xx responses for
      72 hours. **(docs)** Do slow work asynchronously.
- [ ] **Idempotency:** store each provider transaction reference once (unique index). A repeat
      notification returns 200 and changes nothing. **(docs:** Monnify asks for this explicitly.)

## 5. Confirming payment (before marking anything paid)

- [ ] **Re-verify with the provider's status API** before marking the bill paid. Both
      providers recommend this. **(docs)**
  - Monnify: get-transaction-status by `transactionReference` or `paymentReference`.
  - OPay: `POST /api/v1/international/cashier/status` with `reference` or `orderNo` and
    `country`; trust only `data.status === "SUCCESS"`.
- [ ] Match the notification to our payment record by provider reference / account, never by
      amount alone.
- [ ] Amount check, in kobo:
  - paid == due → mark paid
  - paid < due → mark **underpaid**, do not release the order, show the balance
  - paid > due → mark paid + **overpaid**, record the excess for refund
- [ ] **(verify)** OPay callback amount units: the request uses cent units, but the callback
      field is described as "Amount in NGN". Confirm with a sandbox payment.
- [ ] Store on the bill: `paymentMethod` (transfer), provider, `paymentReference`,
      `paymentAmountKobo`, `paidAt`, and payment status (paid / underpaid / overpaid).
- [ ] A late payment to an expired account is still recorded and flagged, never dropped.

## 6. Unmatched and problem payments

- [ ] Payments that verify but can't be tied to an order go to an "unmatched transfers" list.
- [ ] Endpoint for the dashboard to list them and to assign one to a bill (manager/owner
      only, audited).
- [ ] Underpaid and overpaid bills are listable for follow-up.

## 7. Real-time updates

- [ ] After a bill is marked paid, emit a socket event to the branch room on `/realtime`,
      e.g. `bill:paid` with `{ billId, tabId, trackingCode, amountKobo, method, provider,
      reference, status }`.
- [ ] The public tracking page gets the same update for its tracking code (socket room per
      tracking code, or polling `GET /tracking/:code` every few seconds as a fallback).
- [ ] `GET /tracking/:code` returns the payment block: account number, bank name, business
      name, amount due (kobo), expiry timestamp, payment status. Never any secret.
- [ ] Prepay takeaway: a verified payment moves the order into the kitchen queue the same way
      a manual cash confirmation does today.

## 8. Moniepoint ERP (terminal push), if kept

- [ ] ERP integration enabled in the Moniepoint account: POS terminal configuration → POS
      Terminal features. Terminal app version 1.7.2 or higher. **(docs)**
- [ ] Auth: `POST {base_url}/v1/auth` with `clientId`, `clientSecret` → bearer token
      (refresh before `expiresIn`). **(docs)**
- [ ] Push: `POST {base_url}/v1/transactions` with `terminalSerial`, `amount`,
      `merchantReference`, `transactionType: PURCHASE`, optional `paymentMethod`
      (`CARD_PURCHASE`, `POS_TRANSFER`, `ANY`). Success is `202`. Duplicate
      `merchantReference` → `400 "Transaction exists"`: treat as already sent. **(docs)**
- [ ] **No webhook is documented.** Poll
      `GET {base_url}/v1/transactions/merchants/{merchantReference}` until `processingStatus`
      is `PROCESSED` or `CANCELLED`, then map to our push status. **(docs)**
- [ ] Use `https://channel.moniepoint.com` in production. The docs page also links a
      development host; make sure that is not configured in live. **(verify)**

## 9. Go-live test script (sandbox first, then one live ₦100 test)

- [ ] Correct transfer → tracking page shows Paid within seconds, dashboard bill shows
      "Paid · Transfer · provider · reference".
- [ ] Same webhook sent twice → one payment recorded.
- [ ] Webhook with a wrong signature → rejected, nothing changes.
- [ ] Forged "success" webhook with a valid-looking body but no real payment → status
      re-check fails, nothing marked paid.
- [ ] Underpayment → shown as underpaid, order not released.
- [ ] Overpayment → paid + flagged.
- [ ] Payment after expiry → recorded and flagged.
- [ ] Two orders with the same amount at the same time → each matched to the right order.
- [ ] Cashier account tries to change the account number → refused by the server.
- [ ] `GET /branches/:id` response contains no secrets.

---

## Sources

- Monnify – Computing Request Validation Hash: https://teamapt.atlassian.net/wiki/spaces/MON/pages/212008918
- Monnify – Transaction Completion Webhook: https://teamapt.atlassian.net/wiki/spaces/MON/pages/213909300
- Monnify – Collections: https://teamapt.atlassian.net/wiki/spaces/MON/pages/212008611/Monnify+Collections
- Monnify webhooks support article (IP list, not opened): https://support.monnify.com/topics/integrating-monnify-244/monnify-webhooks-events-security-timeout-and-indempotency-601
- Moniepoint – Push Payment Request (API Reference): https://teamapt.atlassian.net/wiki/spaces/EI/pages/1039826999/Push+Payment+Request+API+Reference
- OPay – Bank Transfer Payment: https://documentation.opaycheckout.com/bank-transfer
- OPay – Callback Signature: https://documentation.opaycheckout.com/callback-signature.html
- OPay – Query Payment Status: https://documentation.opaycheckout.com/query-payment-status.html
- OPay – Payment Notifications / Callbacks: https://documentation.opaycheckout.com/payment-notifications-callbacks.html
