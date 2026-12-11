import { CATEGORIES } from "../constants/categories";
import type {
  BillScanResult,
  PaysheetScanResult,
  ScannedItem,
} from "../types";

const GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta";

const PREFERRED_MODELS = [
  "gemini-3.8-flash",
  "gemini-3.5-flash-lite",
  "gemini-2.5-flash",
  "gemini-2.0-flash",
];

const RETRYABLE_STATUSES = new Set([404, 429, 500, 502, 503, 504]);
const MAX_BASE64_LENGTH = 15 * 1024 * 1024;

let cachedWorkingModel: string | null = null;

export class ScannerHttpError extends Error {
  readonly status: number;

  constructor(message: string, status = 500) {
    super(message);
    this.name = "ScannerHttpError";
    this.status = status;
  }
}

function getGeminiKey(): string {
  const key = (process.env.GEMINI_API_KEY ?? "").trim();
  if (!key) {
    throw new ScannerHttpError(
      "Server Gemini API key is not configured. Set GEMINI_API_KEY in the backend environment.",
      500
    );
  }
  return key;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function geminiErrorMessage(body: string): string {
  try {
    const parsed = JSON.parse(body) as { error?: { message?: string } };
    return parsed.error?.message ?? body;
  } catch {
    return body;
  }
}

export function inferCategoryFromName(name: string): string | null {
  const lower = name.toLowerCase();
  const rules: [string, RegExp][] = [
    [
      "Food",
      /\b(rice|bread|milk|egg|eggs|chicken|fish|meat|fruit|veg|vegetable|coffee|tea|juice|water|drink|soda|pizza|burger|meal|lunch|dinner|breakfast|snack|cake|bakery|kottu|hopper|roti|noodle|sugar|flour|oil|butter|cheese|yogurt)\b/,
    ],
    [
      "Transport",
      /\b(uber|pickme|taxi|cab|bus|train|ticket|fuel|petrol|diesel|parking|toll|highway|fare|ride)\b/,
    ],
    [
      "Bills",
      /\b(electricity|electric|water bill|internet|wifi|broadband|dialog|mobitel|airtel|slt|reload|topup|gas|utility|rent|phone)\b/,
    ],
    [
      "Health",
      /\b(pharmacy|medicine|tablet|capsule|syrup|clinic|hospital|doctor|medical|vitamin|bandage|panadol|lab)\b/,
    ],
    [
      "Education",
      /\b(book|notebook|pen|pencil|stationery|tuition|course|class|exam|paper|print|photocopy)\b/,
    ],
    [
      "Shopping",
      /\b(shirt|pant|dress|shoe|bag|clothes|soap|shampoo|toothpaste|detergent|charger|cable|cosmetic|perfume|towel)\b/,
    ],
    [
      "Entertainment",
      /\b(movie|cinema|netflix|spotify|game|concert|park|bowling|streaming)\b/,
    ],
  ];

  for (const [category, pattern] of rules) {
    if (pattern.test(lower)) return category;
  }
  return null;
}

export function parsePositiveNumber(value: unknown): number | undefined {
  if (typeof value === "number") {
    return Number.isFinite(value) && value > 0 ? value : undefined;
  }
  if (typeof value === "string") {
    const cleaned = value.replace(/[^0-9.]/g, "");
    const num = Number(cleaned);
    return cleaned && Number.isFinite(num) && num > 0 ? num : undefined;
  }
  return undefined;
}

function validateImagePayload(
  imageBase64: unknown,
  mimeType: unknown
): { imageBase64: string; mimeType: string } {
  if (typeof imageBase64 !== "string" || !imageBase64.trim()) {
    throw new ScannerHttpError("Missing image data.", 400);
  }
  const cleanBase64 = imageBase64.includes(",")
    ? (imageBase64.split(",")[1] ?? "").trim()
    : imageBase64.trim();

  if (!cleanBase64) {
    throw new ScannerHttpError("Missing image data.", 400);
  }
  if (cleanBase64.length > MAX_BASE64_LENGTH) {
    throw new ScannerHttpError(
      "Image is too large to scan. Please use a smaller or lower-resolution photo.",
      413
    );
  }

  const safeMime =
    typeof mimeType === "string" && mimeType.startsWith("image/")
      ? mimeType
      : "image/jpeg";

  return { imageBase64: cleanBase64, mimeType: safeMime };
}

async function discoverAvailableModels(apiKey: string): Promise<string[]> {
  try {
    const res = await fetch(`${GEMINI_BASE_URL}/models`, {
      headers: { "x-goog-api-key": apiKey },
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      models?: { name: string; supportedGenerationMethods?: string[] }[];
    };
    const candidates = (data.models ?? [])
      .filter((m) => {
        const methods = m.supportedGenerationMethods ?? [];
        const id = m.name.toLowerCase();
        return (
          methods.includes("generateContent") &&
          id.includes("gemini") &&
          !id.includes("tts") &&
          !id.includes("image") &&
          !id.includes("audio") &&
          !id.includes("embedding") &&
          !id.includes("robotics")
        );
      })
      .map((m) => m.name.replace(/^models\//, ""));

    candidates.sort((a, b) => {
      const aFlash = a.includes("flash") ? 1 : 0;
      const bFlash = b.includes("flash") ? 1 : 0;
      if (aFlash !== bFlash) return bFlash - aFlash;
      return b.localeCompare(a);
    });
    return candidates;
  } catch {
    return [];
  }
}

async function callGeminiWithFallback(
  apiKey: string,
  payload: object
): Promise<Response> {
  const modelsToTry = cachedWorkingModel
    ? [
        cachedWorkingModel,
        ...PREFERRED_MODELS.filter((m) => m !== cachedWorkingModel),
      ]
    : [...PREFERRED_MODELS];

  const headers = {
    "Content-Type": "application/json",
    "x-goog-api-key": apiKey,
  };

  const body = JSON.stringify(payload);
  let lastResponse: Response | null = null;
  const availableNon404Models: string[] = [];

  for (const model of modelsToTry) {
    const res = await fetch(
      `${GEMINI_BASE_URL}/models/${model}:generateContent`,
      { method: "POST", headers, body }
    );
    if (res.ok) {
      cachedWorkingModel = model;
      return res;
    }
    lastResponse = res;
    if (!RETRYABLE_STATUSES.has(res.status)) {
      return res;
    }
    if (res.status !== 404) {
      availableNon404Models.push(model);
    }
  }

  const discovered = await discoverAvailableModels(apiKey);
  for (const model of discovered) {
    if (modelsToTry.includes(model)) continue;
    const res = await fetch(
      `${GEMINI_BASE_URL}/models/${model}:generateContent`,
      { method: "POST", headers, body }
    );
    if (res.ok) {
      cachedWorkingModel = model;
      return res;
    }
    lastResponse = res;
    if (!RETRYABLE_STATUSES.has(res.status)) {
      return res;
    }
    if (res.status !== 404) {
      availableNon404Models.push(model);
    }
  }

  for (const waitMs of [1500, 3000]) {
    if (availableNon404Models.length === 0) break;
    await delay(waitMs);
    for (const retryModel of availableNon404Models) {
      const retryRes = await fetch(
        `${GEMINI_BASE_URL}/models/${retryModel}:generateContent`,
        { method: "POST", headers, body }
      );
      if (retryRes.ok) {
        cachedWorkingModel = retryModel;
        return retryRes;
      }
      lastResponse = retryRes;
      if (!RETRYABLE_STATUSES.has(retryRes.status)) {
        return retryRes;
      }
    }
  }

  if (!lastResponse) {
    throw new ScannerHttpError(
      "Could not reach Gemini AI service. Please try again.",
      502
    );
  }
  return lastResponse;
}

async function requestGeminiJson<T>(
  imageBase64: string,
  mimeType: string,
  prompt: string,
  emptyMessage: string
): Promise<T> {
  const apiKey = getGeminiKey();
  const res = await callGeminiWithFallback(apiKey, {
    contents: [
      {
        parts: [
          { inlineData: { mimeType, data: imageBase64 } },
          { text: prompt },
        ],
      },
    ],
    generationConfig: {
      temperature: 0.1,
      maxOutputTokens: 2048,
      responseMimeType: "application/json",
    },
  });

  if (!res.ok) {
    const text = await res.text();
    const detail = geminiErrorMessage(text);
    if (res.status === 403) {
      throw new ScannerHttpError(
        `Gemini API permission denied (403): ${detail}. Check the server GEMINI_API_KEY and enable Generative Language API in Google Cloud Console.`,
        502
      );
    }
    if (res.status === 503) {
      throw new ScannerHttpError(
        "Gemini AI servers are temporarily busy right now (503). Please wait a few seconds and try scanning again.",
        503
      );
    }
    throw new ScannerHttpError(
      `Gemini API error (${res.status}): ${detail}`,
      res.status >= 500 ? 502 : res.status
    );
  }

  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
    promptFeedback?: { blockReason?: string };
  };

  if (data.promptFeedback?.blockReason) {
    throw new ScannerHttpError(
      `Blocked by AI safety filter: ${data.promptFeedback.blockReason}`,
      422
    );
  }

  const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
  if (!rawText.trim()) {
    throw new ScannerHttpError(emptyMessage, 422);
  }

  const cleaned = rawText
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();

  try {
    return JSON.parse(cleaned) as T;
  } catch {
    throw new ScannerHttpError(
      `Could not parse AI response. Got: ${rawText.slice(0, 180)}`,
      502
    );
  }
}

export async function scanBillServer(
  rawImageBase64: unknown,
  rawMimeType: unknown,
  rawCategories?: unknown
): Promise<BillScanResult> {
  const { imageBase64, mimeType } = validateImagePayload(
    rawImageBase64,
    rawMimeType
  );

  const defaultCategories = CATEGORIES.map((c) => c.name);
  const availableCategories =
    Array.isArray(rawCategories) && rawCategories.length > 0
      ? rawCategories
          .map((c) => String(c).trim())
          .filter(Boolean)
      : defaultCategories;

  const categoryList = availableCategories.join(", ");

  const prompt = `You are a smart receipt scanner for PocketWise, a personal finance app.
Read the receipt/bill image carefully and extract EVERY purchased line item, then automatically assign each item one by one to the best matching category.

AVAILABLE CATEGORIES — use ONLY these exact names:
${categoryList}

Category guide:
- Food: groceries, meals, snacks, drinks, bakery, meat, dairy, restaurant items
- Transport: fuel, taxi/Uber/PickMe, bus/train tickets, parking, tolls
- Bills: electricity, water, internet/Wi-Fi, phone reload, gas cylinder, rent
- Education: books, stationery, courses, tuition, printing/photocopy
- Health: pharmacy, medicine, clinic, hospital, medical supplies
- Shopping: clothing, shoes, electronics, toiletries, household items
- Entertainment: movies, games, streaming, events
- Other: only if none of the above apply

Return ONLY a valid JSON object (no markdown fences, no extra text):
{
  "merchant": "store/restaurant name or null",
  "date": "YYYY-MM-DD or null",
  "items": [
    {
      "name": "item name",
      "amount": 0.00,
      "quantity": 1,
      "category": "one exact category from the list above",
      "categoryConfident": true
    }
  ],
  "subtotal": null,
  "tax": null,
  "discount": null,
  "total": null
}

Rules:
- Each entry in "items" must be ONE purchased line item (do NOT include subtotal, tax, discount, cash, change, or grand total as an item).
- "amount" must be the line total as a plain positive number.
- "category" MUST be exactly one of: ${categoryList}.
- Set "categoryConfident": true whenever the category is clear, false only if genuinely ambiguous.
- Use null for missing fields.`;

  const parsed = await requestGeminiJson<
    Partial<BillScanResult & { items: Partial<ScannedItem>[] }>
  >(
    imageBase64,
    mimeType,
    prompt,
    "Could not read the receipt. Try a clearer photo with better lighting."
  );

  const now = Date.now();
  const items: ScannedItem[] = (parsed.items ?? [])
    .map((it) => ({
      ...it,
      amount: parsePositiveNumber(it.amount) ?? 0,
    }))
    .filter((it) => Boolean(it.name) && it.amount > 0)
    .map((it, i) => {
      const name = String(it.name ?? "").trim();
      const rawCat = String(it.category ?? "").trim();
      const matched = availableCategories.find(
        (c) => c.toLowerCase() === rawCat.toLowerCase()
      );
      const inferred =
        !matched || matched === "Other" ? inferCategoryFromName(name) : null;
      const category = inferred ?? matched ?? "Other";
      const categoryConfident =
        inferred !== null
          ? true
          : it.categoryConfident ?? category !== "Other";

      return {
        key: `item-${i}-${now}`,
        name,
        amount: it.amount,
        quantity: it.quantity ? Number(it.quantity) : undefined,
        category,
        categoryConfident,
      };
    });

  if (items.length === 0) {
    throw new ScannerHttpError(
      "No line items found on this receipt. Try a clearer photo where item names and prices are visible.",
      422
    );
  }

  return {
    merchant: parsed.merchant ?? undefined,
    date: parsed.date ?? undefined,
    items,
    subtotal: parsePositiveNumber(parsed.subtotal),
    tax: parsePositiveNumber(parsed.tax),
    discount: parsePositiveNumber(parsed.discount),
    total: parsePositiveNumber(parsed.total),
  };
}

export async function scanPaysheetServer(
  rawImageBase64: unknown,
  rawMimeType: unknown
): Promise<PaysheetScanResult> {
  const { imageBase64, mimeType } = validateImagePayload(
    rawImageBase64,
    rawMimeType
  );

  const prompt = `You are a payslip/paysheet reader for PocketWise, a personal finance app.
Read this salary paysheet / payslip image carefully and extract the employee's monthly take-home pay.

Return ONLY a valid JSON object (no markdown fences, no extra text):
{
  "netSalary": 0.00,
  "grossSalary": null,
  "totalDeductions": null,
  "employer": "company/organization name or null",
  "payPeriod": "month and year e.g. December 2026, or null"
}

Rules:
- "netSalary" is the final Net Pay / Net Salary / Take-Home Pay / Total Payable amount as a plain positive number.
- If there is no separate net pay and only one salary total is shown, use that amount as "netSalary".
- Do NOT return employee IDs, bank account numbers, or tax numbers as salary amounts.
- Use null for missing optional fields.`;

  const parsed = await requestGeminiJson<Partial<PaysheetScanResult>>(
    imageBase64,
    mimeType,
    prompt,
    "Could not read the paysheet. Try a clearer photo with better lighting."
  );

  const netSalary =
    parsePositiveNumber(parsed.netSalary) ??
    parsePositiveNumber(parsed.grossSalary);
  if (!netSalary) {
    throw new ScannerHttpError(
      "Could not detect a monthly salary amount on this paysheet. Please try a clearer photo or enter the amount manually.",
      422
    );
  }

  return {
    netSalary,
    grossSalary: parsePositiveNumber(parsed.grossSalary),
    totalDeductions: parsePositiveNumber(parsed.totalDeductions),
    employer: parsed.employer?.trim() || undefined,
    payPeriod: parsed.payPeriod?.trim() || undefined,
  };
}
