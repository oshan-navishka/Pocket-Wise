import Constants from "expo-constants";
import { CATEGORIES } from "../constants/categories";
import type {
  BillScanResult,
  PaysheetScanResult,
  ScanBillRequest,
  ScanPaysheetRequest,
} from "../types";
import { auth } from "./firebase";

export interface ScanBillInput {
  uri: string;
  base64?: string | null;
  mimeType?: string | null;
}

async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const base64 = result.includes(",") ? result.split(",")[1] : result;
      if (!base64) {
        reject(new Error("Could not encode image as base64."));
        return;
      }
      resolve(base64);
    };
    reader.onerror = () => reject(new Error("FileReader failed to read image."));
    reader.readAsDataURL(blob);
  });
}

async function uriToBase64(uri: string): Promise<string> {
  if (uri.startsWith("data:") && uri.includes(",")) {
    return uri.split(",")[1] ?? "";
  }

  try {
    const response = await fetch(uri);
    const blob = await response.blob();
    return await blobToBase64(blob);
  } catch {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.responseType = "blob";
      xhr.onload = () => {
        blobToBase64(xhr.response as Blob).then(resolve).catch(reject);
      };
      xhr.onerror = () => reject(new Error("Could not load image from device."));
      xhr.open("GET", uri);
      xhr.send();
    });
  }
}

async function resolveImageInput(
  input: ScanBillInput | string
): Promise<{ imageBase64: string; mimeType: string }> {
  const asset: ScanBillInput =
    typeof input === "string" ? { uri: input } : input;
  const imageBase64 = asset.base64
    ? asset.base64
    : await uriToBase64(asset.uri);
  const mimeType = asset.mimeType || "image/jpeg";
  return { imageBase64, mimeType };
}

function resolveApiUrl(path: string): string {
  const envBase = (process.env.EXPO_PUBLIC_API_BASE_URL ?? "")
    .trim()
    .replace(/\/$/, "");
  if (envBase) {
    return `${envBase}${path}`;
  }

  const routerExtra = Constants.expoConfig?.extra?.router as
    | { origin?: string | boolean; generatedOrigin?: string }
    | undefined;
  const configuredOrigin =
    typeof routerExtra?.origin === "string" && routerExtra.origin.trim()
      ? routerExtra.origin.trim()
      : typeof routerExtra?.generatedOrigin === "string" &&
          routerExtra.generatedOrigin.trim()
        ? routerExtra.generatedOrigin.trim()
        : "";

  if (configuredOrigin) {
    return `${configuredOrigin.replace(/\/$/, "")}${path}`;
  }

  // In development (Expo CLI / Metro) and on web, relative paths resolve to the active origin.
  return path;
}

async function postScanEndpoint<TResult>(
  path: string,
  payload: object
): Promise<TResult> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error("Please log in to use the scanner.");
  }

  const idToken = await currentUser.getIdToken();
  const url = resolveApiUrl(path);

  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(payload),
    });
  } catch (err: unknown) {
    const detail = err instanceof Error ? err.message : "";
    if (url.startsWith("/")) {
      throw new Error(
        "Scanner backend URL is not configured for this build. Set EXPO_PUBLIC_API_BASE_URL or expo-router origin to your deployed server URL."
      );
    }
    throw new Error(
      detail
        ? `Could not reach scanner service: ${detail}`
        : "Network error while contacting scanner service. Check your internet connection and try again."
    );
  }

  const rawText = await res.text();
  let parsed:
    | { success: true; result: TResult }
    | { success: false; error?: string }
    | null = null;
  try {
    parsed = JSON.parse(rawText) as
      | { success: true; result: TResult }
      | { success: false; error?: string };
  } catch {
    throw new Error(
      `Scanner server returned an unexpected response (${res.status}).`
    );
  }

  if (!res.ok || !parsed || !parsed.success) {
    const errorMsg =
      parsed && "error" in parsed && parsed.error
        ? parsed.error
        : `Scan failed (${res.status}).`;
    throw new Error(errorMsg);
  }

  return parsed.result;
}

export async function scanBill(
  input: ScanBillInput | string
): Promise<BillScanResult> {
  const { imageBase64, mimeType } = await resolveImageInput(input);
  const body: ScanBillRequest = {
    imageBase64,
    mimeType,
    availableCategories: CATEGORIES.map((c) => c.name),
  };
  return postScanEndpoint<BillScanResult>("/api/scan-bill", body);
}

export async function scanPaysheet(
  input: ScanBillInput | string
): Promise<PaysheetScanResult> {
  const { imageBase64, mimeType } = await resolveImageInput(input);
  const body: ScanPaysheetRequest = {
    imageBase64,
    mimeType,
  };
  return postScanEndpoint<PaysheetScanResult>("/api/scan-paysheet", body);
}
