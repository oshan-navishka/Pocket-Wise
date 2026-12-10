export async function POST(): Promise<Response> {
  return Response.json(
    { success: false, error: "Use the client-side billScannerService instead." },
    { status: 410 }
  );
}
