import { ScannerHttpError } from "./geminiScannerServer";
import { AuthError, verifyFirebaseRequest } from "./serverAuth";

/**
 * Shared request wrapper for Expo Router scan API routes:
 * verifies Firebase Auth, parses JSON body, and maps domain/auth errors cleanly.
 */
export async function handleScanPost<TBody, TResult>(
  request: Request,
  runner: (body: TBody) => Promise<TResult>
): Promise<Response> {
  try {
    await verifyFirebaseRequest(request);

    let body: TBody;
    try {
      body = (await request.json()) as TBody;
    } catch {
      return Response.json(
        { success: false, error: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    if (!body || typeof body !== "object") {
      return Response.json(
        { success: false, error: "Request body must be a JSON object." },
        { status: 400 }
      );
    }

    const result = await runner(body);
    return Response.json({ success: true, result });
  } catch (err: unknown) {
    if (err instanceof AuthError || err instanceof ScannerHttpError) {
      return Response.json(
        { success: false, error: err.message },
        { status: err.status }
      );
    }
    const message =
      err instanceof Error ? err.message : "Unexpected server error.";
    return Response.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
