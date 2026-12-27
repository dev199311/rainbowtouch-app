import { router, useLocalSearchParams } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  Image,
  ImageBackground,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { Workflow, site, Session } from "./Workflow";

const groups = [
  {
    name: "Billing & dispatch",
    items: [
      ["TX", "Tax Invoice", "taxinvoice", "#64def4"],
      ["PF", "Pro-forma Invoice", "performainvoice", "#cfadff"],
      ["CN", "Credit Note", "creditnote", "#ffce76"],
      ["DC", "Delivery Challan", "deliverychallan", "#87bfff"],
    ],
  },
  {
    name: "Reports",
    items: [
      ["RP", "Reports", "invoicereports", "#64efb5"],
      ["GST", "GST JSON Report", "gst-report", "#87bfff"],
    ],
  },
  {
    name: "Products & gallery",
    items: [
      ["HS", "Products & HSN", "billing-products", "#ffce76"],
      ["UP", "Upload Images", "uploadimage", "#ffaacf"],
      ["DL", "Delete Images", "imageDeletion", "#ff9696"],
    ],
  },
];
const api = site + "/rtiservices/";
function Login({ enter }: { enter: (session: Session) => void }) {
  const [username, user] = useState(""),
    [password, pass] = useState(""),
    [error, fail] = useState("");
  const [busy, wait] = useState(false),
    [visible, show] = useState(false);
  async function submit() {
    if (busy) return;
    if (!username.trim() || !password)
      return fail("Enter your username and password.");
    wait(true);
    fail("");
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetch(api + "login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
        signal: controller.signal,
      });
      const data = await response.json();
      if (
        response.ok &&
        data.result === "success" &&
        typeof data.token === "string" &&
        data.token
      ) {
        enter({ token: data.token, time: Date.now() });
      } else
        fail(
          typeof data.message === "string"
            ? data.message
            : "Sign in failed. Check your details.",
        );
    } catch {
      fail("Could not reach Rainbow Touch. Check your connection and retry.");
    } finally {
      clearTimeout(timer);
      wait(false);
    }
  }
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: "center",
          padding: 22,
        }}
      >
        <View style={s.panel}>
          <Image
            source={require("./logo.png")}
            style={{ width: 60, height: 68, alignSelf: "center" }}
          />
          <Text
            style={{ textAlign: "center", color: "#395274", fontWeight: "600" }}
          >
            Rainbow Touch India
          </Text>
          <Text
            style={{
              fontSize: 28,
              fontWeight: "700",
              textAlign: "center",
              marginBottom: 10,
            }}
          >
            Sign In
          </Text>
          <TextInput
            accessibilityLabel="Username"
            style={s.input}
            value={username}
            onChangeText={user}
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="Enter username"
            placeholderTextColor="#63728a"
          />
          <View style={[s.input, s.line]}>
            <TextInput
              accessibilityLabel="Password"
              style={{ flex: 1, color: "#102240", fontSize: 16 }}
              value={password}
              onChangeText={pass}
              secureTextEntry={!visible}
              autoComplete="current-password"
              placeholder="Enter password"
              placeholderTextColor="#63728a"
              onSubmitEditing={submit}
            />
            <Pressable hitSlop={10} onPress={() => show(!visible)}>
              <Text style={{ color: "#075ace" }}>
                {visible ? "Hide" : "Show"}
              </Text>
            </Pressable>
          </View>
          {!!error && (
            <Text accessibilityRole="alert" style={{ color: "#a12335" }}>
              {error}
            </Text>
          )}
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={submit}
            style={{
              padding: 16,
              backgroundColor: "#0869e7",
              borderRadius: 12,
              alignItems: "center",
            }}
          >
            {busy ? (
              <ActivityIndicator color="white" />
            ) : (
              <Text style={s.label}>Login</Text>
            )}
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
export default function App() {
  const [session, set] = useState<Session | null>(null);
  const { operation } = useLocalSearchParams();
  const tool = groups.flatMap((g) => g.items).find((i) => i[2] === operation);
  function select(item: string[] | null) {
    router.setParams({
      operation: item?.[2] ?? "",
      branch: "",
      kind: "",
      invoice: "",
    });
  }
  function logout() {
    select(null);
    set(null);
  }
  useEffect(() => {
    if (!session) return;
    const end = session.time + 3600000;
    const timeout = setTimeout(logout, Math.max(0, end - Date.now()));
    const listener = AppState.addEventListener("change", () => {
      if (Date.now() >= end) logout();
    });
    return () => {
      clearTimeout(timeout);
      listener.remove();
    };
  }, [session]);
  return (
    <SafeAreaProvider>
      <ImageBackground
        source={{ uri: api + "download/general/bg" }}
        style={{ flex: 1, backgroundColor: "#102240" }}
      >
        <StatusBar barStyle="light-content" />
        <SafeAreaView
          style={{
            flex: 1,
            backgroundColor: session ? "#07152bec" : "#07152b88",
          }}
        >
          {!session ? (
            <Login enter={set} />
          ) : tool ? (
            <Workflow
              key={tool[2]}
              path={tool[2]}
              title={tool[1]}
              session={session}
              close={() => select(null)}
              logout={logout}
            />
          ) : (
            <ScrollView
              contentContainerStyle={{
                padding: 20,
                maxWidth: 760,
                width: "100%",
                alignSelf: "center",
              }}
            >
              <View style={s.line}>
                <Text
                  style={{
                    color: "#ace5ff",
                    fontWeight: "700",
                    letterSpacing: 1,
                  }}
                >
                  RAINBOW TOUCH INDIA
                </Text>
                <Pressable onPress={logout} hitSlop={8}>
                  <Text style={{ color: "white", paddingVertical: 14 }}>
                    Log out
                  </Text>
                </Pressable>
              </View>
              <Text style={[s.label, { fontSize: 34 }]}>Operations</Text>
              {groups.map((group) => (
                <View key={group.name}>
                  <Text
                    style={{
                      color: "#bdcee3",
                      marginTop: 24,
                      marginBottom: 10,
                      fontWeight: "600",
                    }}
                  >
                    {group.name}
                  </Text>
                  <View
                    style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}
                  >
                    {group.items.map((item) => (
                      <Pressable
                        key={item[2]}
                        accessibilityRole="button"
                        accessibilityLabel={item[1]}
                        onPress={() => select(item)}
                        style={({ pressed }) => [
                          s.card,
                          { opacity: pressed ? 0.6 : 1 },
                        ]}
                      >
                        <View style={s.line}>
                          <Text
                            style={{
                              backgroundColor: item[3] + "22",
                              color: item[3],
                              padding: 9,
                              borderRadius: 10,
                              fontWeight: "800",
                            }}
                          >
                            {item[0]}
                          </Text>
                          <Text style={{ color: item[3], fontSize: 23 }}>
                            ›
                          </Text>
                        </View>
                        <Text style={s.label}>{item[1]}</Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              ))}
            </ScrollView>
          )}
        </SafeAreaView>
      </ImageBackground>
    </SafeAreaProvider>
  );
}
const s = StyleSheet.create({
  panel: {
    backgroundColor: "white",
    borderRadius: 20,
    padding: 24,
    gap: 15,
    width: "100%",
    maxWidth: 410,
    alignSelf: "center",
  },
  input: {
    minHeight: 54,
    borderWidth: 1,
    borderColor: "#c2cede",
    borderRadius: 12,
    paddingHorizontal: 14,
    color: "#102240",
    fontSize: 16,
  },
  label: { fontSize: 17, fontWeight: "700", color: "white" },
  line: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  card: {
    flexBasis: "47%",
    flexGrow: 1,
    minWidth: 128,
    minHeight: 116,
    gap: 14,
    padding: 14,
    backgroundColor: "#162943",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#304661",
  },
});
