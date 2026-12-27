import React, { useState, useContext } from "react";
import { Text, View, Switch, Alert, Pressable } from "react-native";
import { router } from "expo-router";
import { pendingRequest } from "./pending";
import { InvoicePreview } from "./InvoicePreview";
import {
  Api,
  Card,
  Field,
  Pick,
  DateField,
  Button,
  Heading,
  s,
  day,
  useData,
  useTask,
  Billing,
  choices,
  pdf,
  share,
} from "./common";
import {
  DuplicateInvoice,
  blank,
  documentBody,
  estimate,
  validLine,
  Fields,
  Line,
} from "./documents";
function Address({
  field,
  label,
  value,
  change,
}: {
  field: string;
  label: string;
  value: string;
  change: (v: string) => void;
}) {
  const [search, set] = useState(false);
  const { data } = useData<{ address: string }[]>(
    search && value.trim().length >= 4
      ? "customers/search?field=" +
          field +
          "&q=" +
          encodeURIComponent(value.trim())
      : "",
    300,
  );
  return (
    <>
      <Field
        multi
        label={label}
        value={value}
        placeholder="Name, GSTIN, phone or full address"
        change={(v) => {
          change(v);
          set(true);
        }}
      />
      {data?.map((r) => (
        <Pressable
          key={r.address}
          style={s.input}
          onPress={() => {
            change(r.address);
            set(false);
          }}
        >
          <Text>{r.address}</Text>
        </Pressable>
      ))}
    </>
  );
}
export function Document({
  type,
  top,
  dirty,
}: {
  type: string;
  top: () => void;
  dirty: React.RefObject<boolean>;
}) {
  const { data, status } = useData<Billing>("billing");
  const [step, go] = useState(0),
    [f, set] = useState<Fields>({
      orderDate: day(),
      date: day(),
      buyerDate: day(),
      deliveryNoteDate: day(),
    });
  const [lines, update] = useState<Line[]>([blank]),
    [same, toggle] = useState(false);
  const [result, save] = useState<Uint8Array>();
  const api = useContext(Api),
    { busy, run } = useTask();
  if (!data) return status;
  const dc = type === "challan",
    options = data.options,
    totals = estimate(lines, f.taxType);
  const bind = (key: string, label: string) => ({
    label,
    value: f[key] || "",
    change: (v: string) => {
      dirty.current = true;
      set({ ...f, [key]: v });
    },
  });
  const fields = dc
    ? [
        ["placeOfSupply", "Place of supply"],
        ["deliveryFor", "Delivery for"],
        ["receivedBy", "Received by"],
        ["deliveredBy", "Delivered by"],
      ]
    : [
        ["referenceNumber", "Reference number"],
        ["dispatchedThrough", "Dispatched through"],
        ["destination", "Destination"],
      ];
  const extra = dc
    ? []
    : [
        ["otherRefrences", "Other references"],
        ["buyerOrderNumber", "Buyer order number"],
        ["dispatchDocNo", "Dispatch document number"],
        ["termsOfDelivery", "Terms of delivery"],
      ];
  function move(n: number) {
    go(n);
    top();
  }
  function next() {
    if (step === 0) {
      const required = [
        ["taxState", "Tax state"],
        ["taxType", "Tax type"],
        ...fields,
      ];
      if (!dc) {
        required.push(["buyerAddress", "Buyer address"]);
        if (!same) required.push(["consigneeAddress", "Consignee address"]);
      }
      const missing = required.find(([k]) => !f[k]?.trim());
      if (missing)
        return Alert.alert(
          "Complete the details",
          missing[1] + " is required.",
        );
    }
    if (step === 1) {
      const invalid = lines.findIndex((l) => !validLine(l, dc));
      if (invalid >= 0)
        return Alert.alert(
          "Check item " + (invalid + 1),
          "Complete each field and use non-negative numbers.",
        );
    }
    move(step + 1);
  }
  const send = () =>
    run(async () => {
      const body = documentBody(type, f, lines, same);
      const request = await pendingRequest(type, f.taxState, body);
      try {
        const bytes = await pdf(
          await api("generateInvoice", "POST", body, request.key),
        );
        request.complete();
        dirty.current = false;
        save(bytes);
      } catch (error) {
        if (!(error instanceof DuplicateInvoice)) throw error;
        request.complete();
        Alert.alert("Invoice already generated", error.message, [
          { text: "Close", style: "cancel" },
          {
            text: "Go to Reports",
            onPress: () => {
              dirty.current = false;
              router.setParams({
                operation: "invoicereports",
                branch: f.taxState,
                kind: type,
                invoice: error.invoiceNo,
              });
            },
          },
        ]);
        return;
      }
      top();
    });
  if (result)
    return (
      <Card>
        <Heading>Document generated</Heading>
        <Text>
          Saved on the server. You can also retrieve this PDF from Reports.
        </Text>
        <Button
          title="Save or share PDF"
          onPress={() => run(() => share(type + ".pdf", result))}
        />
      </Card>
    );
  const summary = !dc && (
    <Card>
      <Text style={s.label}>Estimated amount • GST included</Text>
      <Heading>₹ {totals.total.toFixed(2)}</Heading>
      <Text>
        Taxable ₹ {totals.amount.toFixed(2)} · GST ₹ {totals.tax.toFixed(2)}
      </Text>
      <Text>The server calculates final amounts on the PDF.</Text>
    </Card>
  );
  return (
    <>
      <View style={s.row}>
        {["Details", "Items", "Review"].map((t, i) => (
          <Text
            key={t}
            style={{
              flex: 1,
              textAlign: "center",
              paddingVertical: 10,
              borderBottomWidth: 3,
              borderColor: i <= step ? "#1466db" : "#d1deed",
              color: i === step ? "#095ed1" : "#465a76",
              fontWeight: "700",
            }}
          >
            {i + 1} {t}
          </Text>
        ))}
      </View>
      {step === 0 && (
        <>
          <Card>
            <Heading>Document details</Heading>
            <Pick
              {...bind("taxState", "Tax state")}
              options={options.branches}
            />
            <Pick {...bind("taxType", "Tax type")} options={options.taxTypes} />
            <Field
              {...bind(
                dc ? "challanNo" : "invoiceNo",
                dc
                  ? "Challan reference (optional)"
                  : "Invoice number (optional)",
              )}
              placeholder={dc ? "Reference" : "Auto-assigned if empty"}
            />
            <DateField {...bind(dc ? "date" : "orderDate", "Date")} />
          </Card>
          {!dc && (
            <Card>
              <Heading>Customer</Heading>
              <Address
                field="buyerAddress"
                {...bind("buyerAddress", "Buyer address")}
              />
              <View style={s.row}>
                <Switch value={same} onValueChange={toggle} />
                <Text>Consignee same as buyer</Text>
              </View>
              {!same && (
                <Address
                  field="consigneeAddress"
                  {...bind("consigneeAddress", "Consignee address")}
                />
              )}
            </Card>
          )}
          <Card>
            <Heading>Dispatch</Heading>
            {fields.map(([k, l]) => (
              <Field key={k} {...bind(k, l)} />
            ))}
          </Card>
          {!dc && (
            <Card>
              <Heading>Order & delivery</Heading>
              {extra.map(([k, l]) => (
                <Field key={k} {...bind(k, l + " (optional)")} />
              ))}
              <DateField {...bind("buyerDate", "Buyer date")} />
              <DateField {...bind("deliveryNoteDate", "Delivery note date")} />
            </Card>
          )}
        </>
      )}
      {step === 1 && (
        <>
          {lines.map((line, i) => {
            function item(k: keyof Line, label: string) {
              return {
                value: line[k],
                label,
                change: (v: string) => {
                  dirty.current = true;
                  update(
                    lines.map((l, n) =>
                      n === i
                        ? {
                            ...l,
                            [k]: v,
                            ...(k === "productId"
                              ? {
                                  hsn:
                                    data?.products.find(
                                      (p) => String(p.id) === v,
                                    )?.hsn || "",
                                }
                              : {}),
                          }
                        : l,
                    ),
                  );
                },
              };
            }
            return (
              <Card key={i}>
                <Heading>Item {i + 1}</Heading>
                <Pick
                  {...item("productId", "Product")}
                  options={data.products.map((p) => ({
                    text: p.name,
                    value: String(p.id),
                  }))}
                />
                <Pick
                  {...item("hsn", "HSN / SAC")}
                  options={choices(data.codes)}
                />
                <Field numeric {...item("qty", "Quantity")} />
                <Pick {...item("ratePerQty", "Unit")} options={options.units} />
                {!dc && (
                  <>
                    <Field numeric {...item("rate", "Rate per unit (₹)")} />
                    <Pick {...item("gst", "GST")} options={options.gst} />
                    <Field {...item("pcomment", "Comment (optional)")} />
                  </>
                )}
                {lines.length > 1 && (
                  <Button
                    title="Remove item"
                    kind="danger"
                    onPress={() => update(lines.filter((_, n) => n !== i))}
                  />
                )}
              </Card>
            );
          })}
          {lines.length < (dc ? 5 : 7) && (
            <Button
              title="+ Add item"
              kind="light"
              onPress={() => update([...lines, blank])}
            />
          )}
          {summary}
        </>
      )}
      {step === 2 && (
        <>
          <InvoicePreview
            type={type}
            fields={f}
            lines={lines}
            same={same}
            billing={data}
            details={[...fields, ...extra]}
            edit={move}
            busy={busy}
          />
          <Text>This creates a live record on Rainbow Touch.</Text>
        </>
      )}
      <View style={s.row}>
        {step > 0 && (
          <Button
            kind="light"
            title="Back"
            disabled={busy}
            onPress={() => move(step - 1)}
          />
        )}
        <Button
          title={
            busy ? "Generating…" : step === 2 ? "Generate PDF" : "Continue"
          }
          disabled={busy}
          onPress={step === 2 ? send : next}
        />
      </View>
    </>
  );
}
