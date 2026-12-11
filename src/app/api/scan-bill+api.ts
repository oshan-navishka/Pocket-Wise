import { scanBillServer } from "../../services/geminiScannerServer";
import { handleScanPost } from "../../services/scanApiHandler";
import type { ScanBillRequest } from "../../types";

export async function POST(request: Request): Promise<Response> {
  return handleScanPost<Partial<ScanBillRequest>, Awaited<ReturnType<typeof scanBillServer>>>(
    request,
    (body) =>
      scanBillServer(
        body.imageBase64,
        body.mimeType,
        body.availableCategories
      )
  );
}
