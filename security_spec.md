# Ayuvera Natural — Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Verified Google Identity Required**: Every authenticated write across `users`, `carts`, `orders`, and `orders/{orderId}/items` requires `request.auth != null && request.auth.token.email_verified == true`.
2. **Strict PII Isolation**: `users/{userId}` and `orders/{orderId}` hold customer PII (email, phone, shipping address). Read (`get`, `list`) access is restricted solely to `resource.data.userId == request.auth.uid` (or `request.auth.uid == userId`).
3. **COD-Only Payment Gateway**: An `Order` document can only be created with `paymentMethod == 'COD'`, `paymentStatus == 'pending_cod'`, and `orderStatus == 'confirmed'`.
4. **Pricing & Math Integrity**: `totalInr == subtotalInr + shippingInr`, `shippingInr` is strictly `0` or `49`, and `lineTotalInr == unitPriceInr * quantity` on every `OrderItem`.
5. **Atomicity & Master Gate**: An `OrderItem` under `/orders/{orderId}/items/{itemId}` cannot be created unless its parent order document exists after the same batch (`existsAfter(/databases/$(database)/documents/orders/$(orderId))`) and belongs to `request.auth.uid`.
6. **Terminal State Locking**: Once an order reaches `cancelled`, `shipped`, or `delivered`, the customer can no longer mutate it. Customers may only transition `confirmed` -> `cancelled` (updating `orderStatus`, `paymentStatus`, `updatedAt` only).
7. **Server Timestamps & Immortality**: `createdAt` must equal `request.time` on creation and never change on update; `updatedAt` must equal `request.time` on every write. `userId`, `orderNumber`, `customerEmail`, and pricing fields are immutable after order creation.

## 2. The "Dirty Dozen" Attack Payloads
1. **Spoofed Order Owner**: Create `/orders/ord_1` with `userId: "victim-uid"` while authenticated as `"attacker-uid"`. -> `PERMISSION_DENIED`
2. **Unverified Email Write**: Create `/orders/ord_2` with valid schema but `request.auth.token.email_verified: false`. -> `PERMISSION_DENIED`
3. **Non-COD Gateway Injection**: Create `/orders/ord_3` with `paymentMethod: "CARD"` or `paymentStatus: "paid"`. -> `PERMISSION_DENIED`
4. **Negative Total Tampering**: Create `/orders/ord_4` with `subtotalInr: -500, shippingInr: 0, totalInr: -500`. -> `PERMISSION_DENIED`
5. **Shadow Field Injection**: Create `/users/u1` with extra ghost field `isAdmin: true`. -> `PERMISSION_DENIED`
6. **Client Timestamp Forgery**: Create `/orders/ord_5` with `createdAt` set to a fake past timestamp instead of `request.time`. -> `PERMISSION_DENIED`
7. **ID Poisoning**: Create `/orders/` with a 150-character document ID containing spaces or `$`. -> `PERMISSION_DENIED`
8. **Blanket List Scraping**: Attempt `list` on `/orders` without `where('userId', '==', auth.uid)`. -> `PERMISSION_DENIED`
9. **Cross-User Order Read**: Attempt `get` on `/orders/victim_order` as `"attacker-uid"`. -> `PERMISSION_DENIED`
10. **Status Shortcutting**: Update `/orders/ord_6` from `confirmed` directly to `delivered`. -> `PERMISSION_DENIED`
11. **Post-Cancellation Mutation**: Update `/orders/ord_7` when `existing().orderStatus == 'cancelled'`. -> `PERMISSION_DENIED`
12. **Orphaned Order Item**: Create `/orders/nonexistent_order/items/item_1` outside an atomic order batch. -> `PERMISSION_DENIED`

## 3. Verification Checklist
- Run `@firebase/eslint-plugin-security-rules` against `DRAFT_firestore.rules` with zero errors.
- Confirm every collection in `firebase-blueprint.json` has an explicit `match` block under the default-deny safety net.
- Confirm `firestore.rules` is deployed via `fax.DeployRules`.
