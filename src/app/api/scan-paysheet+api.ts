import { scanPaysheetServer } from "../../services/geminiScannerServer";
import { handleScanPost } from "../../services/scanApiHandler";
import type { ScanPaysheetRequest } from "../../types";

export async function POST(request: Request): Promise<Response> {
  return handleScanPost<
    Partial<ScanPaysheetRequest>,
    Awaited<ReturnType<typeof scanPaysheetServer>>
  >(request, (body) => scanPaysheetServer(body.imageBase64, body.mimeType));
}
