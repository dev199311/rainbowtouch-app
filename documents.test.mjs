import { test } from "node:test";
import assert from "node:assert/strict";
import {
  blank,
  documentBody,
  types,
  estimate,
  validLine,
} from "./documents.ts";
const date = "2026-10-21";
const fields = {
  taxState: "delhi",
  taxType: "central",
  date,
  orderDate: date,
  buyerDate: date,
  deliveryNoteDate: date,
  buyerAddress: "Buyer",
  consigneeAddress: "Consignee",
  referenceNumber: "REF",
  destination: "Delhi",
  dispatchedThrough: "Truck",
  receivedBy: "Buyer",
  deliveredBy: "Driver",
  placeOfSupply: "Delhi",
  deliveryFor: "Buyer",
};
const line = {
  ...blank,
  productId: "123",
  ratePerQty: "pcs",
  hsn: "1234",
  rate: "25.5",
  qty: "2",
  gst: "18",
};
for (const type of Object.values(types))
  test(type + " request", () => {
    const body = documentBody(type, fields, [line], true);
    assert.equal(body, documentBody(type, fields, [line], true));
    const data = JSON.parse(body);
    assert.equal(data.type, type);
    if (type === "challan") {
      assert.deepEqual(data.items, [
        { sno: 1, productId: "123", hsn: "1234", qty: "2", unit: "pcs" },
      ]);
      assert.equal(data.date.slice(0, 10), date);
    } else {
      assert.equal(data.productname1, "");
      assert.equal(data.productId1, "123");
      assert.equal(data.ratePerQty1, "pcs");
      assert.equal(data.productId7, "");
      assert.equal(data.otherRefrences, "");
      assert.equal(data.orderDate.slice(0, 10), date);
      assert.equal(data.consigneeAddress, fields.buyerAddress);
      assert.equal(
        JSON.parse(documentBody(type, fields, [line], false)).consigneeAddress,
        "Consignee",
      );
    }
  });
test("totals and incomplete lines", () => {
  assert.equal(estimate([line], "central").total, 60.18);
  assert.equal(estimate([line, line], "state").total, 120.36);
  assert.equal(validLine({ ...line, qty: "-4" }, false), false);
  assert.equal(validLine({ ...line, rate: "" }, true), true);
  assert.equal(validLine({ ...line, rate: "" }, false), false);
});

import { pendingKey, requestError, DuplicateInvoice } from "./documents.ts";
test("only unchanged pending bodies reuse the saved key", () => {
  const key = "1234567890abcdef";
  const saved = JSON.stringify({ key, digest: "first" });
  assert.equal(pendingKey(saved, "first"), key);
  assert.equal(pendingKey(saved, "edited"), undefined);
  assert.equal(pendingKey("{", "first"), undefined);
  assert.equal(pendingKey("", "first"), undefined);
});
test("only a recognized duplicate opens the report shortcut", () => {
  const result = {
    code: "duplicate_invoice",
    invoiceNo: 125,
    message: "Already generated",
  };
  const error = requestError(409, result);
  assert.ok(error instanceof DuplicateInvoice);
  assert.equal(error.invoiceNo, "125");
  assert.equal(error.message, result.message);
  assert.ok(
    !(
      requestError(409, { message: "Number taken" }) instanceof DuplicateInvoice
    ),
  );
  assert.ok(!(requestError(500, result) instanceof DuplicateInvoice));
});
