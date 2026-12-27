import { useLocalSearchParams } from "expo-router";
import React, { useContext, useState } from "react";
import { View, Text } from "react-native";
import { File, Paths } from "expo-file-system";
import { shareAsync } from "expo-sharing";
import { Zip, ZipPassThrough } from "fflate";
import {
  Api,
  Card,
  Field,
  Pick,
  DateField,
  Button,
  Heading,
  s,
  useData,
  useTask,
  choices,
  pdf,
  share,
  confirm,
} from "./common";
type Report = {
  items: { refnum: number; date: string; gstType: string }[];
  months: string[];
  total: number;
};
const branches = [
  { value: "odisha", text: "Odisha" },
  { value: "delhi", text: "Delhi" },
];
const kinds = [
  { value: "tax", text: "Tax Invoice" },
  { value: "pro", text: "Pro-forma Invoice" },
  { value: "credit", text: "Credit Note" },
  { value: "challan", text: "Delivery Challan" },
];
export function Reports({ gst }: { gst: boolean }) {
  const params = useLocalSearchParams();
  const [state, branch] = useState(
      branches.find((b) => b.value === params.branch)?.value ?? "odisha",
    ),
    [type, kind] = useState(
      kinds.find((k) => k.value === params.kind)?.value ?? "tax",
    );
  const [fromDate, from] = useState(""),
    [toDate, to] = useState(""),
    [q, search] = useState(
      typeof params.invoice === "string" && /^[0-9]{1,10}$/.test(params.invoice)
        ? params.invoice
        : "",
    );
  const [page, go] = useState(0),
    [size, limit] = useState("10"),
    [sort, order] = useState("refnum"),
    [direction, dir] = useState("desc");
  const [months, choose] = useState<string[]>([]),
    [progress, note] = useState("");
  const { busy, run } = useTask(),
    api = useContext(Api);
  const scope = type + "/" + state,
    root = "invoice-reports/" + scope + "?";
  const { data, status, retry } = useData<Report>(
    gst
      ? ""
      : root +
          new URLSearchParams({
            fromDate,
            toDate,
            q,
            page: String(page),
            size,
            sort,
            direction,
            includeMonths: "1",
          }).toString(),
    300,
  );
  const filter = (fn: (v: string) => void) => (v: string) => {
    go(0);
    fn(v);
  };
  const changeScope = (fn: (v: string) => void) =>
    filter((v) => {
      choose([]);
      fn(v);
    });
  async function download(ref: number) {
    const record = await (await api("getInvoice/" + scope + "/" + ref)).json();
    return pdf(
      await api(
        "downloadInvoice",
        "POST",
        typeof record.data === "string"
          ? record.data
          : JSON.stringify(record.data),
      ),
    );
  }
  async function archive() {
    const output = new File(Paths.cache, "Reports-" + Date.now() + ".zip");
    output.create();
    const handle = output.open();
    let count = 0;
    try {
      const zip = new Zip((err, chunk) => {
        if (err) throw err;
        handle.writeBytes(chunk);
      });
      for (const month of months) {
        const [y, m] = month.split("-").map(Number);
        const last = new Date(y, m, 0).getDate();
        for (let p = 0; ; p++) {
          const response: Report = await (
            await api(
              root +
                "size=100&page=" +
                p +
                "&fromDate=" +
                month +
                "-01&toDate=" +
                month +
                "-" +
                last,
            )
          ).json();
          for (const item of response.items) {
            note(month + " · PDF " + ++count);
            const bytes = await download(item.refnum);
            const entry = new ZipPassThrough("Invoice_" + item.refnum + ".pdf");
            zip.add(entry);
            entry.push(bytes, true);
          }
          if (!response.items.length || (p + 1) * 100 >= response.total) break;
        }
      }
      zip.end();
    } finally {
      handle.close();
      note("");
    }
    if (!count) throw Error("No invoices for these months.");
    await shareAsync(output.uri);
  }
  return (
    <View pointerEvents={busy ? "none" : "auto"} style={{ gap: 12 }}>
      <Card>
        <Heading>{gst ? "GST filing period" : "Find records"}</Heading>
        <Pick
          label="State"
          value={state}
          change={changeScope(branch)}
          options={branches}
        />
        {!gst && (
          <>
            <Pick
              label="Document"
              value={type}
              change={changeScope(kind)}
              options={kinds}
            />
            <Field
              label="Search"
              value={q}
              change={filter(search)}
              placeholder="Invoice number"
            />
          </>
        )}
        <DateField
          label="From"
          value={fromDate}
          change={filter(from)}
          optional={!gst}
        />
        <DateField
          label="To"
          value={toDate}
          change={filter(to)}
          optional={!gst}
        />
        {gst ? (
          <>
            <Text>Choose dates in the same calendar month.</Text>
            <Button
              disabled={!fromDate || !toDate || busy}
              title={busy ? "Preparing…" : "Save or share JSON"}
              onPress={() =>
                run(async () => {
                  if (
                    fromDate > toDate ||
                    fromDate.slice(0, 7) !== toDate.slice(0, 7)
                  )
                    throw Error(
                      "Choose an ordered date range within one month.",
                    );
                  const report = await (
                    await api(
                      "getTaxInvoiceReport?" +
                        new URLSearchParams({
                          state,
                          fromDate,
                          toDate,
                        }).toString(),
                    )
                  ).json();
                  await share(
                    "gst-report-" +
                      state +
                      "-" +
                      fromDate +
                      "-to-" +
                      toDate +
                      ".json",
                    JSON.stringify(report, null, 2),
                  );
                })
              }
            />
          </>
        ) : (
          <>
            <Pick
              label="Sort by"
              value={sort}
              options={[
                { value: "refnum", text: "Number" },
                { value: "date", text: "Date" },
                { value: "gstType", text: "Tax type" },
              ]}
              change={filter(order)}
            />
            <Button
              kind="light"
              title={direction === "desc" ? "↓ Descending" : "↑ Ascending"}
              onPress={() => filter(dir)(direction === "desc" ? "asc" : "desc")}
            />
            <Pick
              label="Rows per page"
              options={choices(["5", "10", "20", "50", "100"])}
              value={size}
              change={filter(limit)}
            />
          </>
        )}
      </Card>
      {status}
      {data && (
        <>
          {data.months.length > 0 && (
            <Card>
              <Heading>Monthly ZIP</Heading>
              <Pick
                label="Select up to six months, independent of filters"
                value=""
                options={choices(
                  data.months.filter((m) => !months.includes(m)),
                )}
                change={(v) => {
                  if (months.length < 6) choose([...months, v]);
                }}
              />
              {months.map((m) => (
                <Button
                  key={m}
                  title={m + "  ×"}
                  kind="light"
                  onPress={() => choose(months.filter((x) => x !== m))}
                />
              ))}
              {!!months.length && (
                <Button
                  title={progress || "Export selected months"}
                  onPress={() => run(archive)}
                />
              )}
            </Card>
          )}
          <Heading>
            {data.total} records {busy ? " · Working…" : ""}
          </Heading>
          {data.items.map((item) => (
            <Card key={item.refnum}>
              <Heading>#{item.refnum}</Heading>
              <Text>
                {item.date} · {item.gstType}
              </Text>
              <View style={s.row}>
                <Button
                  title="Share PDF"
                  onPress={() =>
                    run(async () =>
                      share(
                        "Invoice_" + item.refnum + ".pdf",
                        await download(item.refnum),
                      ),
                    )
                  }
                />
                <Button
                  title="Delete"
                  kind="danger"
                  onPress={() =>
                    confirm(
                      "Delete " +
                        type +
                        " #" +
                        item.refnum +
                        " from " +
                        state +
                        "?",
                      () =>
                        run(async () => {
                          await api(
                            "deleteInvoice/" + scope + "/" + item.refnum,
                            "DELETE",
                          );
                          go(0);
                          retry();
                        }),
                    )
                  }
                />
              </View>
            </Card>
          ))}
          <View style={s.row}>
            <Button
              disabled={!page}
              kind="light"
              title="Previous"
              onPress={() => go(page - 1)}
            />
            <Text>Page {page + 1}</Text>
            <Button
              disabled={(page + 1) * Number(size) >= data.total}
              title="Next"
              onPress={() => go(page + 1)}
            />
          </View>
        </>
      )}
    </View>
  );
}
