import React, { useEffect, useMemo, useRef } from "react";
import {
  Alert,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { Api, client, Session, TaskLock } from "./common";
import { Document } from "./Document";
import { types } from "./documents";
import { Reports } from "./Reports";
import { Gallery, Products } from "./Catalog";
export { site, type Session } from "./common";
export function Workflow({
  path,
  title,
  session,
  close,
  logout,
}: {
  path: string;
  title: string;
  session: Session;
  close: () => void;
  logout: () => void;
}) {
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null),
    dirty = useRef(false);
  const lock = useRef(false);
  const api = useMemo(() => client(session, logout), [session, logout]);
  function top() {
    scroll.current?.scrollTo({ y: 0, animated: false });
  }
  function back() {
    if (lock.current) {
      Alert.alert("Operation in progress", "Please wait for it to finish.");
      return true;
    }
    if (!dirty.current) close();
    else
      Alert.alert("Discard this document?", "Unsaved entries will be lost.", [
        { text: "Keep editing", style: "cancel" },
        { text: "Discard", style: "destructive", onPress: close },
      ]);
    return true;
  }
  useEffect(() => {
    const listener = BackHandler.addEventListener("hardwareBackPress", back);
    return () => listener.remove();
  });
  return (
    <Api.Provider value={api}>
      <TaskLock.Provider value={lock}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={{ padding: 18, gap: 8 }}>
            <Pressable hitSlop={8} onPress={back}>
              <Text
                style={{ color: "#8fe2ff", fontWeight: "600", fontSize: 16 }}
              >
                ‹ Operations
              </Text>
            </Pressable>
            <Text style={{ color: "white", fontSize: 25, fontWeight: "700" }}>
              {title}
            </Text>
          </View>
          <ScrollView
            ref={scroll}
            style={{
              backgroundColor: "#eff4fa",
              borderTopLeftRadius: 22,
              borderTopRightRadius: 22,
            }}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{
              padding: 16,
              paddingBottom: 52,
              maxWidth: 710,
              width: "100%",
              alignSelf: "center",
              gap: 14,
            }}
          >
            {types[path] ? (
              <Document type={types[path]} top={top} dirty={dirty} />
            ) : path === "billing-products" ? (
              <Products top={top} />
            ) : path === "uploadimage" || path === "imageDeletion" ? (
              <Gallery upload={path === "uploadimage"} />
            ) : (
              <Reports gst={path === "gst-report"} />
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </TaskLock.Provider>
    </Api.Provider>
  );
}
