import {
  digestStringAsync,
  CryptoDigestAlgorithm,
  randomUUID,
} from "expo-crypto";
import { File, Paths } from "expo-file-system";
import { pendingKey } from "./documents";

// One pending submission per branch and document type. Never store addresses or tokens.
export async function pendingRequest(
  type: string,
  branch: string,
  body: string,
) {
  const scope = await digestStringAsync(
    CryptoDigestAlgorithm.SHA256,
    JSON.stringify([type, branch]),
  );
  const file = new File(Paths.document, "pending-" + scope + ".json");
  const digest = await digestStringAsync(CryptoDigestAlgorithm.SHA256, body);
  const previous = file.exists ? await file.text() : "";
  const key = pendingKey(previous, digest) ?? randomUUID();
  const record = JSON.stringify({ digest, key });
  if (record !== previous) file.write(record);
  return {
    key,
    complete() {
      try {
        if (file.exists && file.textSync() === record) file.delete();
      } catch {
        // A cache cleanup error must not hide a successfully received PDF.
      }
    },
  };
}
