export const types: Record<string, string> = {
  taxinvoice: "tax",
  performainvoice: "pro",
  creditnote: "credit",
  deliverychallan: "challan",
};
export type Fields = Record<string, string>;
export const blank = {
  productId: "",
  hsn: "",
  qty: "",
  ratePerQty: "",
  rate: "",
  gst: "",
  pcomment: "",
};
export type Line = typeof blank;
export function documentBody(
  type: string,
  f: Fields,
  lines: Line[],
  same: boolean,
) {
  const common = { type, taxState: f.taxState, taxType: f.taxType };
  const iso = (day: string) => day + "T12:00:00.000Z";
  if (type === "challan")
    return JSON.stringify({
      ...common,
      challanNo: f.challanNo || "",
      date: iso(f.date),
      placeOfSupply: f.placeOfSupply,
      deliveryFor: f.deliveryFor,
      receivedBy: f.receivedBy,
      deliveredBy: f.deliveredBy,
      items: lines.map(({ productId, hsn, qty, ratePerQty }, i) => ({
        sno: i + 1,
        productId,
        hsn,
        qty,
        unit: ratePerQty,
      })),
    });
  const data: Fields = {
    ...common,
    invoiceNo: f.invoiceNo || "",
    buyerAddress: f.buyerAddress,
    consigneeAddress: same ? f.buyerAddress : f.consigneeAddress,
    orderDate: iso(f.orderDate),
    buyerDate: iso(f.buyerDate),
    deliveryNoteDate: iso(f.deliveryNoteDate),
  };
  for (const k of [
    "referenceNumber",
    "otherRefrences",
    "buyerOrderNumber",
    "dispatchDocNo",
    "dispatchedThrough",
    "destination",
    "termsOfDelivery",
  ])
    data[k] = f[k] || "";
  for (let i = 1; i <= 7; i++) {
    data["productname" + i] = "";
    for (const [key, value] of Object.entries(lines[i - 1] || blank))
      data[key + i] = value;
  }
  return JSON.stringify(data);
}
export function estimate(lines: Line[], taxType: string) {
  const parts = taxType === "central" ? 1 : 2;
  let amount = 0,
    tax = 0;
  for (const l of lines) {
    const line = Number((Number(l.rate) * Number(l.qty)).toFixed(2));
    amount += line;
    tax += parts * Number(((Number(l.gst) / parts / 100) * line).toFixed(2));
  }
  return { amount, tax, total: amount + tax };
}
export function validLine(l: Line, challan: boolean) {
  const amount = (v: string) => /^\d*\.?\d+$/.test(v) && Number.isFinite(+v);
  return Boolean(
    l.productId &&
    l.hsn &&
    l.ratePerQty &&
    amount(l.qty) &&
    (challan || (l.gst && amount(l.rate))),
  );
}

export function pendingKey(record: string, digest: string): string | undefined {
  if (!record) return;
  try {
    const saved = JSON.parse(record);
    if (
      saved?.digest === digest &&
      typeof saved.key === "string" &&
      /^[a-zA-Z0-9_-]{16,80}$/.test(saved.key)
    )
      return saved.key;
  } catch {
    // Interrupted write. Never replay an unverified request ID.
  }
}

export class DuplicateInvoice extends Error {
  invoiceNo: string;
  constructor(message: string, number: string) {
    super(message);
    this.invoiceNo = number;
  }
}
export function requestError(
  status: number,
  result?: { code?: string; message?: string; invoiceNo?: number } | null,
) {
  const number = String(result?.invoiceNo);
  if (
    status === 409 &&
    result?.code === "duplicate_invoice" &&
    /^[1-9]\d{0,9}$/.test(number)
  ) {
    return new DuplicateInvoice(
      result.message || `Invoice No. ${number} is available in Reports.`,
      number,
    );
  }
  return new Error(result?.message || "Request failed (" + status + ")");
}
