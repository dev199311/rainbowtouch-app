import React, { useState, useContext } from "react";
import { View, Text, Pressable, Switch, Image, Alert } from "react-native";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as Picker from "expo-image-picker";
import { randomUUID } from "expo-crypto";
import {
  Api,
  base,
  Card,
  Field,
  Pick,
  Button,
  Heading,
  s,
  useData,
  useTask,
  choices,
  confirm,
  Billing,
  Product,
} from "./common";
export function Products({ top }: { top: () => void }) {
  const { data, status, retry } = useData<Billing>("billing?includeInactive=1");
  const [draft, edit] = useState<Product>(),
    [code, set] = useState(""),
    [q, search] = useState(""),
    [missing, filter] = useState(false),
    [limit, more] = useState(30);
  const api = useContext(Api),
    { busy, run } = useTask();
  if (!data) return status;
  const products = data.products.filter(
    (p) =>
      (!missing || !p.hsn) &&
      (p.name + " " + (p.hsn || "")).toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <View style={{ gap: 12 }} pointerEvents={busy ? "none" : "auto"}>
      {draft ? (
        <Card>
          <Heading>{draft.id ? "Edit product" : "New product"}</Heading>
          <Field
            label="Product name"
            value={draft.name}
            change={(name) => edit({ ...draft, name })}
          />
          <Pick
            label="HSN / SAC"
            value={draft.hsn || ""}
            options={[
              { value: "", text: "Unassigned" },
              ...choices(data.codes),
            ]}
            change={(hsn) => edit({ ...draft, hsn })}
          />
          <View style={s.row}>
            <Switch
              value={!!draft.active}
              onValueChange={(active) => edit({ ...draft, active })}
            />
            <Text>Active</Text>
          </View>
          <View style={s.row}>
            <Button
              kind="light"
              title="Cancel"
              onPress={() => edit(undefined)}
            />
            <Button
              title="Save product"
              disabled={!draft.name.trim()}
              onPress={() =>
                run(async () => {
                  await api(
                    "billing/products" + (draft.id ? "/" + draft.id : ""),
                    draft.id ? "PUT" : "POST",
                    JSON.stringify({ ...draft, active: Boolean(draft.active) }),
                  );
                  edit(undefined);
                  retry();
                  Alert.alert("Product saved");
                })
              }
            />
          </View>
        </Card>
      ) : (
        <Button
          title="+ Add product"
          onPress={() => edit({ name: "", hsn: "", active: true })}
        />
      )}
      <Card>
        <Field
          label="New HSN / SAC"
          numeric
          value={code}
          change={set}
          placeholder="4 to 8 digits"
        />
        <Button
          title="Add code"
          kind="light"
          disabled={!/^\d{4,8}$/.test(code)}
          onPress={() =>
            run(async () => {
              await api("billing/hsn", "POST", JSON.stringify({ code }));
              if (draft) edit({ ...draft, hsn: code });
              set("");
              retry();
              Alert.alert(
                "Code saved",
                draft
                  ? "Save the product to assign this code."
                  : "Available for billing.",
              );
            })
          }
        />
      </Card>
      {!draft && (
        <>
          <Card>
            <Field
              label="Search products"
              value={q}
              change={search}
              placeholder="Name or HSN"
            />
            <View style={s.row}>
              <Switch value={missing} onValueChange={filter} />
              <Text>Missing HSN only</Text>
            </View>
          </Card>
          <Heading>{products.length} products</Heading>
          {products.slice(0, limit).map((p) => (
            <Pressable
              key={p.id}
              onPress={() => {
                edit(p);
                top();
              }}
              style={s.card}
            >
              <Text style={s.label}>{p.name}</Text>
              <Text>
                HSN {p.hsn || "unassigned"} ·{" "}
                {Number(p.active) ? "Active" : "Inactive"} · Edit
              </Text>
            </Pressable>
          ))}
          {limit < products.length && (
            <Button title="Show more" onPress={() => more(limit + 30)} />
          )}
        </>
      )}
    </View>
  );
}
type Photo = {
  id: string;
  uri: string;
  caption: string;
  order: string;
  status: string;
};
export function Gallery({ upload }: { upload: boolean }) {
  const { data, status } =
    useData<{ id: string; name: string; slug: string }[]>("catalog");
  const [category, select] = useState(""),
    [photos, set] = useState<Photo[]>([]),
    [selected, mark] = useState<string[]>([]);
  const path = "media/" + encodeURIComponent(category);
  const images = useData<{ id: string; thumbnail: string }[]>(
    category && !upload ? path : "",
  );
  const { busy, run } = useTask(),
    api = useContext(Api);
  function patch(id: string, changes: Partial<Photo>) {
    set((old) => old.map((p) => (p.id === id ? { ...p, ...changes } : p)));
  }
  function pick(camera: boolean) {
    run(async () => {
      if (camera && !(await Picker.requestCameraPermissionsAsync()).granted)
        throw Error("Enable camera access in Settings to take photos.");
      const result = camera
        ? await Picker.launchCameraAsync({ mediaTypes: ["images"] })
        : await Picker.launchImageLibraryAsync({
            mediaTypes: ["images"],
            allowsMultipleSelection: true,
          });
      if (result.canceled) return;
      const rows = result.assets.map((a) => ({
        id: randomUUID(),
        uri: a.uri,
        caption: "",
        order: "0",
        status: (a.fileSize || 0) > 20971520 ? "Over 20 MB" : "Ready",
      }));
      set((old) => [...old, ...rows]);
    });
  }
  const pending = photos.filter(
    (p) => p.status !== "Uploaded" && p.status !== "Over 20 MB",
  );
  async function send() {
    for (const p of pending) {
      try {
        patch(p.id, { status: "Preparing…" });
        const ctx = ImageManipulator.manipulate(p.uri);
        const original = await ctx.renderAsync();
        if (Math.max(original.width, original.height) > 1920)
          ctx.resize(
            original.width > original.height
              ? { width: 1920 }
              : { height: 1920 },
          );
        const file = await (
          await ctx.renderAsync()
        ).saveAsync({ format: SaveFormat.JPEG, compress: 0.9 });
        const body = new FormData();
        body.append("file", {
          name: p.id + ".jpg",
          uri: file.uri,
          type: "image/jpeg",
        } as unknown as Blob);
        body.append("uploadId", p.id);
        body.append("caption", p.caption);
        body.append("order", p.order || "0");
        patch(p.id, { status: "Uploading…" });
        await api(path, "POST", body);
        patch(p.id, { status: "Uploaded" });
      } catch (e) {
        patch(p.id, {
          status: "Failed · " + (e instanceof Error ? e.message : "Retry"),
        });
      }
    }
  }
  async function remove() {
    const failed: string[] = [];
    for (const id of selected) {
      try {
        await api(path + "/" + encodeURIComponent(id), "DELETE");
      } catch {
        failed.push(id);
      }
    }
    mark(failed);
    images.retry();
    Alert.alert(
      "Deleted " +
        (selected.length - failed.length) +
        " of " +
        selected.length +
        " images",
    );
  }
  return (
    <View pointerEvents={busy ? "none" : "auto"} style={{ gap: 12 }}>
      {status}
      {data && (
        <Card>
          <Pick
            label="Gallery category"
            value={category}
            options={data.map((c) => ({
              value: String(c.id),
              text: (c.slug ? "" : "New Arrivals · ") + c.name,
            }))}
            change={(v) => {
              if (v !== category) {
                select(v);
                set([]);
                mark([]);
              }
            }}
          />
        </Card>
      )}
      {!!category &&
        (upload ? (
          <>
            <View style={s.row}>
              <Button title="Camera" onPress={() => pick(true)} />
              <Button title="Choose photos" onPress={() => pick(false)} />
            </View>
            {photos.map((p) => (
              <Card key={p.id}>
                <Image
                  source={{ uri: p.uri }}
                  style={{ height: 160, borderRadius: 10 }}
                  resizeMode="contain"
                />
                <Text style={s.label}>{p.status}</Text>
                {p.status !== "Uploaded" && (
                  <>
                    <Field
                      label="Caption"
                      value={p.caption}
                      change={(caption) => patch(p.id, { caption })}
                    />
                    <Field
                      numeric
                      label="Display order"
                      value={p.order}
                      change={(order) => patch(p.id, { order })}
                    />
                    <Button
                      kind="light"
                      title="Remove from list"
                      onPress={() => set(photos.filter((x) => x.id !== p.id))}
                    />
                  </>
                )}
              </Card>
            ))}
            {!!pending.length && (
              <Button
                title={
                  busy ? "Working…" : "Upload " + pending.length + " photos"
                }
                onPress={() => run(send)}
              />
            )}
          </>
        ) : (
          <>
            {images.status}
            {images.data && (
              <>
                <Button
                  kind="danger"
                  disabled={!selected.length || busy}
                  title={"Delete selected (" + selected.length + ")"}
                  onPress={() =>
                    confirm(
                      "Delete " + selected.length + " photos permanently?",
                      () => run(remove),
                    )
                  }
                />
                {!images.data.length && <Text>Gallery is empty.</Text>}
                <View
                  style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
                >
                  {images.data.map((img) => {
                    const checked = selected.includes(img.id);
                    return (
                      <Pressable
                        key={img.id}
                        accessibilityRole="checkbox"
                        accessibilityLabel={img.id}
                        accessibilityState={{ checked }}
                        onPress={() =>
                          mark(
                            checked
                              ? selected.filter((x) => x !== img.id)
                              : [...selected, img.id],
                          )
                        }
                        style={{
                          width: "47%",
                          padding: 4,
                          backgroundColor: checked ? "#085fd3" : "white",
                          borderRadius: 10,
                        }}
                      >
                        <Image
                          source={{ uri: base + img.thumbnail }}
                          style={{
                            aspectRatio: 1,
                            width: "100%",
                            borderRadius: 8,
                          }}
                        />
                        <Text
                          style={{
                            padding: 6,
                            color: checked ? "white" : "#285080",
                          }}
                        >
                          {checked ? "✓ Selected" : "Select"}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            )}
          </>
        ))}
    </View>
  );
}
