import { requestError } from "./documents";
import React, { createContext, useContext, useState, useEffect } from "react";
import {
  Alert,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  Platform,
  ActivityIndicator,
} from "react-native";
import DatePicker from "@react-native-community/datetimepicker";
import { File, Paths } from "expo-file-system";
import { shareAsync } from "expo-sharing";
export const site = "https://rainbowtouchindia.com";
export const base = site + "/rtiservices/";
export type Session = { token: string; time: number };
export type Option = { text: string; value: string };
export type Product = {
  id?: number;
  name: string;
  hsn: string | null;
  active: boolean;
};
export type Billing = {
  products: Product[];
  codes: string[];
  options: Record<string, Option[]>;
};
export function client(session: Session, logout: () => void) {
  return async (
    path: string,
    method = "GET",
    body?: string | FormData,
    key?: string,
    signal?: AbortSignal,
  ) => {
    if (Date.now() - session.time >= 3600000) {
      logout();
      throw Error("Session expired");
    }
    const timer = new AbortController();
    const cancel = () => timer.abort();
    signal?.addEventListener("abort", cancel);
    const limit = setTimeout(cancel, 90000);
    try {
      const res = await fetch(base + path, {
        method,
        signal: timer.signal,
        body,
        headers: {
          Authorization: session.token,
          ...(typeof body === "string"
            ? { "Content-Type": "application/json" }
            : {}),
          ...(key ? { "Idempotency-Key": key } : {}),
        },
      });
      if (res.status === 401) logout();
      if (!res.ok)
        throw requestError(res.status, await res.json().catch(() => null));
      return res;
    } finally {
      clearTimeout(limit);
      signal?.removeEventListener("abort", cancel);
    }
  };
}
export const Api = createContext<ReturnType<typeof client>>(async () => {
  throw Error("Missing login");
});
export function useData<T>(path: string, delay = 0) {
  const api = useContext(Api),
    [refresh, reload] = useState(0);
  const [result, set] = useState<{ path: string; data?: T; error?: string }>({
    path: "",
  });
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    set({ path });
    const timer = setTimeout(() => {
      api(path, "GET", undefined, undefined, controller.signal)
        .then((r) => r.json())
        .then((data) => {
          if (!controller.signal.aborted) set({ path, data });
        })
        .catch((e) => {
          if (!controller.signal.aborted) set({ path, error: e.message });
        });
    }, delay);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [path, refresh, api, delay]);
  const current = result.path === path ? result : null;
  return {
    data: current?.data,
    retry: () => reload((x) => x + 1),
    status:
      !path || current?.data ? null : current?.error ? (
        <Card>
          <Text>{current.error}</Text>
          <Button title="Try again" onPress={() => reload((x) => x + 1)} />
        </Card>
      ) : (
        <ActivityIndicator color="#1765cd" />
      ),
  };
}
export const TaskLock = createContext<React.RefObject<boolean>>({
  current: false,
});
export function useTask() {
  const lock = useContext(TaskLock),
    [busy, set] = useState(false);
  async function run(fn: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    set(true);
    try {
      await fn();
    } catch (e) {
      Alert.alert(
        "Could not finish",
        e instanceof Error ? e.message : "Please retry.",
      );
    } finally {
      set(false);
      lock.current = false;
    }
  }
  return { busy, run };
}
export function confirm(message: string, yes: () => void) {
  Alert.alert("Confirm deletion", message, [
    { text: "Cancel", style: "cancel" },
    { text: "Delete", style: "destructive", onPress: yes },
  ]);
}
export async function share(name: string, content: Uint8Array | string) {
  const file = new File(Paths.cache, Date.now() + "-" + name);
  file.write(content);
  await shareAsync(file.uri);
}
export async function pdf(response: Response) {
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (String.fromCharCode(...bytes.slice(0, 5)) !== "%PDF-")
    throw Error("Expected a PDF. Check Reports before trying again.");
  return bytes;
}
export const s = StyleSheet.create({
  card: {
    backgroundColor: "white",
    padding: 16,
    gap: 13,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#dfe7f2",
  },
  row: { flexDirection: "row", gap: 10, alignItems: "center" },
  title: { fontSize: 19, fontWeight: "700", color: "#122844" },
  label: { fontSize: 14, fontWeight: "600", color: "#354966" },
  input: {
    backgroundColor: "#f6f9fd",
    borderColor: "#ccdaeb",
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 12,
    color: "#132945",
    fontSize: 16,
    minHeight: 48,
  },
});
export function Card({ children }: React.PropsWithChildren) {
  return <View style={s.card}>{children}</View>;
}
export function Heading({ children }: React.PropsWithChildren) {
  return <Text style={s.title}>{children}</Text>;
}
export function Button({
  title,
  onPress,
  disabled = false,
  kind = "primary",
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  kind?: "primary" | "light" | "danger";
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        opacity: disabled ? 0.45 : pressed ? 0.7 : 1,
        flexGrow: 1,
        flexShrink: 1,
        padding: 13,
        borderRadius: 12,
        backgroundColor:
          kind === "primary"
            ? "#095ed1"
            : kind === "danger"
              ? "#ffe9ed"
              : "#e7f1ff",
      })}
    >
      <Text
        style={{
          fontSize: 15,
          textAlign: "center",
          fontWeight: "700",
          color:
            kind === "primary"
              ? "white"
              : kind === "danger"
                ? "#ad1d38"
                : "#144f99",
        }}
      >
        {title}
      </Text>
    </Pressable>
  );
}
type Input = { label: string; value: string; change: (v: string) => void };
export function Field({
  label,
  value,
  change,
  numeric,
  multi,
  placeholder,
}: Input & { numeric?: boolean; multi?: boolean; placeholder?: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        style={[s.input, multi && { minHeight: 88, textAlignVertical: "top" }]}
        multiline={multi}
        keyboardType={numeric ? "decimal-pad" : "default"}
        value={value}
        onChangeText={change}
        placeholderTextColor="#748298"
        placeholder={placeholder}
      />
    </View>
  );
}
export const choices = (list: string[]) =>
  list.map((value) => ({ value, text: value }));
export function Pick({
  label,
  value,
  change,
  options,
}: Input & { options: Option[] }) {
  const [open, set] = useState(false),
    [q, search] = useState("");
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          search("");
          set(true);
        }}
        style={[s.row, s.input]}
      >
        <Text
          style={{
            flex: 1,
            fontSize: 16,
            color: value ? "#132945" : "#697990",
          }}
        >
          {options.find((o) => o.value === value)?.text || "Select…"}
        </Text>
        <Text>⌄</Text>
      </Pressable>
      <Modal
        visible={open}
        transparent
        animationType="slide"
        onRequestClose={() => set(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "#06182f99",
            justifyContent: "flex-end",
          }}
        >
          <View style={[s.card, { height: "78%", paddingBottom: 36 }]}>
            <View style={s.row}>
              <Heading>{label}</Heading>
              <Button title="Close" kind="light" onPress={() => set(false)} />
            </View>
            <TextInput
              style={s.input}
              value={q}
              onChangeText={search}
              placeholder="Search"
              placeholderTextColor="#65728a"
            />
            <FlatList
              keyboardShouldPersistTaps="handled"
              data={options.filter((o) =>
                o.text.toLowerCase().includes(q.trim().toLowerCase()),
              )}
              keyExtractor={(o) => o.value}
              ListEmptyComponent={<Text>No matches</Text>}
              renderItem={({ item }) => (
                <Pressable
                  style={{
                    paddingVertical: 16,
                    borderBottomWidth: 1,
                    borderColor: "#e2ebf7",
                  }}
                  onPress={() => {
                    change(item.value);
                    set(false);
                  }}
                >
                  <Text style={{ fontSize: 17, color: "#112c52" }}>
                    {value === item.value ? "✓  " : ""}
                    {item.text}
                  </Text>
                </Pressable>
              )}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}
export function day(date = new Date()) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}
export function DateField({
  label,
  value,
  change,
  optional,
}: Input & { optional?: boolean }) {
  const [open, set] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>{label}</Text>
      <View style={s.row}>
        <Button
          kind="light"
          title={value || "Choose date"}
          onPress={() => set(!open)}
        />
        {optional && !!value && (
          <Button kind="light" title="Clear" onPress={() => change("")} />
        )}
      </View>
      {open && (
        <DatePicker
          mode="date"
          display={Platform.OS === "ios" ? "inline" : "default"}
          themeVariant="light"
          value={value ? new Date(value + "T12:00:00") : new Date()}
          onChange={(_, date) => {
            set(false);
            if (date) change(day(date));
          }}
        />
      )}
    </View>
  );
}
