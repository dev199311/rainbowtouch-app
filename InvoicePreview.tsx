import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Billing, Card } from "./common";
import { Fields, Line, estimate } from "./documents";

const money = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
});
const titles: Record<string, string> = {
  tax: "Tax invoice",
  pro: "Pro forma invoice",
  credit: "Credit note",
  challan: "Delivery challan",
};
function date(value: string) {
  return new Date(value + "T12:00:00Z").toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}
function Pair({ label, value }: { label: string; value: string }) {
  return (
    <View style={p.row}>
      <Text style={p.meta}>{label}</Text>
      <Text selectable style={p.value}>
        {value}
      </Text>
    </View>
  );
}
export function InvoicePreview({
  type,
  fields: f,
  lines,
  same,
  billing,
  details,
  edit,
  busy,
}: {
  type: string;
  fields: Fields;
  lines: Line[];
  same: boolean;
  billing: Billing;
  details: string[][];
  edit: (step: number) => void;
  busy: boolean;
}) {
  const dc = type === "challan";
  const totals = estimate(lines, f.taxType);
  const option = (key: string, value: string) =>
    billing.options[key]?.find((o) => o.value === value)?.text || value;
  function heading(title: string, step: number) {
    return (
      <View style={p.row}>
        <Text style={p.title}>{title}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={step ? "Edit items" : "Edit document details"}
          disabled={busy}
          hitSlop={8}
          onPress={() => edit(step)}
        >
          <Text style={p.edit}>Edit</Text>
        </Pressable>
      </View>
    );
  }
  return (
    <>
      <View style={p.hero}>
        <View style={p.row}>
          <Text style={p.brand}>RAINBOW TOUCH</Text>
          <Text style={p.badge}>PREVIEW</Text>
        </View>
        <Text style={p.name}>{titles[type]}</Text>
        <Text style={p.light}>
          {date(dc ? f.date : f.orderDate)} · {option("branches", f.taxState)}
        </Text>
        <Text style={p.light}>
          {dc ? "Reference" : "Invoice no."}{" "}
          {(dc ? f.challanNo : f.invoiceNo) || "Assigned on issue"}
        </Text>
        {!dc && (
          <View style={p.total}>
            <Text style={p.light}>Estimated total including GST</Text>
            <Text selectable style={p.amount}>
              {money.format(totals.total)}
            </Text>
          </View>
        )}
      </View>
      <Card>
        {heading(dc ? "Delivery details" : "Billing & delivery", 0)}
        {!dc && (
          <>
            <Text style={p.caption}>BILL TO</Text>
            <Text selectable style={p.body}>
              {f.buyerAddress}
            </Text>
            <Text style={p.caption}>SHIP TO</Text>
            <Text selectable style={p.body}>
              {same ? "Same as billing address" : f.consigneeAddress}
            </Text>
            <View style={p.rule} />
            <Pair label="Buyer date" value={date(f.buyerDate)} />
            <Pair label="Delivery date" value={date(f.deliveryNoteDate)} />
          </>
        )}
        <Pair label="Tax type" value={option("taxTypes", f.taxType)} />
        {details.map(([k, label]) =>
          f[k] ? <Pair key={k} label={label} value={f[k]} /> : null,
        )}
      </Card>
      <Card>
        {heading(`Items (${lines.length})`, 1)}
        {lines.map((l, i) => (
          <View style={p.item} key={i}>
            <View style={p.row}>
              <Text style={p.product}>
                {i + 1}.{" "}
                {
                  billing.products.find(
                    (product) => String(product.id) === l.productId,
                  )?.name
                }
              </Text>
              {!dc && (
                <Text style={p.value}>
                  {money.format(estimate([l], f.taxType).amount)}
                </Text>
              )}
            </View>
            <Text style={p.meta}>
              {l.qty} {l.ratePerQty}
              {!dc && " × " + money.format(Number(l.rate))}
            </Text>
            <Text style={p.meta}>
              HSN {l.hsn}
              {!dc && "  ·  GST " + l.gst + "%"}
            </Text>
            {!!l.pcomment && <Text style={p.body}>{l.pcomment}</Text>}
          </View>
        ))}
        {!dc && (
          <>
            <View style={p.rule} />
            <Pair label="Taxable amount" value={money.format(totals.amount)} />
            {f.taxType === "central" ? (
              <Pair label="IGST" value={money.format(totals.tax)} />
            ) : (
              <>
                <Pair label="CGST" value={money.format(totals.tax / 2)} />
                <Pair label="SGST" value={money.format(totals.tax / 2)} />
              </>
            )}
            <View style={p.sum}>
              <Pair
                label="Estimated total"
                value={money.format(totals.total)}
              />
            </View>
            <Text style={p.meta}>
              The issued PDF shows the final rounded amount.
            </Text>
          </>
        )}
      </Card>
    </>
  );
}
const p = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    flexWrap: "wrap",
  },
  hero: { backgroundColor: "#10294b", borderRadius: 19, padding: 20, gap: 7 },
  brand: {
    color: "#89efd1",
    fontSize: 12,
    letterSpacing: 1.4,
    fontWeight: "800",
  },
  badge: {
    color: "#cde2ff",
    backgroundColor: "#23466e",
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 7,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1,
  },
  name: { color: "white", fontSize: 25, fontWeight: "800", marginTop: 5 },
  light: { color: "#daebff", fontSize: 14 },
  total: {
    marginTop: 9,
    borderTopWidth: 1,
    borderColor: "#375677",
    paddingTop: 14,
    gap: 4,
  },
  amount: {
    color: "white",
    fontSize: 30,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  title: { color: "#122844", fontWeight: "800", fontSize: 18 },
  edit: {
    color: "#095abf",
    fontSize: 15,
    fontWeight: "700",
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: "#ecf4ff",
    borderRadius: 8,
  },
  caption: {
    fontWeight: "800",
    fontSize: 11,
    letterSpacing: 1.2,
    color: "#456388",
  },
  body: { color: "#19334f", fontSize: 15, lineHeight: 22 },
  meta: { color: "#506681", fontSize: 14, flexShrink: 1 },
  value: {
    color: "#132e4e",
    fontSize: 15,
    fontWeight: "700",
    flexShrink: 1,
    fontVariant: ["tabular-nums"],
  },
  product: { fontWeight: "700", color: "#122844", fontSize: 16, flexShrink: 1 },
  rule: { height: 1, backgroundColor: "#dee7f1" },
  item: { borderTopWidth: 1, borderColor: "#e4edf6", paddingTop: 13, gap: 6 },
  sum: { backgroundColor: "#e5f6f1", borderRadius: 10, padding: 12 },
});
