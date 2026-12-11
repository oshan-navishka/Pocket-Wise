import { firebaseConfig } from "../constants/firebaseConfig";

export class AuthError extends Error {
  readonly status: number;

  constructor(message: string, status = 401) {
    super(message);
    this.name = "AuthError";
    this.status = status;
  }
}

export interface VerifiedUser {
  uid: string;
  email?: string;
}

/**
 * Verifies a Firebase ID token from the Authorization: Bearer header
 * via Firebase Identity Toolkit so it works in both Node and WinterCG runtimes.
 */
export async function verifyFirebaseRequest(
  request: Request
): Promise<VerifiedUser> {
  const authHeader = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  const idToken = match?.[1]?.trim();

  if (!idToken) {
    throw new AuthError("Authentication required. Please log in again.", 401);
  }

  const webApiKey =
    process.env.FIREBASE_WEB_API_KEY ?? firebaseConfig.apiKey;

  let res: Response;
  try {
    res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(webApiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      }
    );
  } catch {
    throw new AuthError(
      "Could not reach Firebase Auth to verify your session.",
      503
    );
  }

  if (!res.ok) {
    throw new AuthError(
      "Invalid or expired session. Please log in again.",
      401
    );
  }

  const data = (await res.json()) as {
    users?: { localId?: string; email?: string; disabled?: boolean }[];
  };
  const account = data.users?.[0];

  if (!account?.localId || account.disabled) {
    throw new AuthError(
      "Invalid or disabled account. Please log in again.",
      401
    );
  }

  return {
    uid: account.localId,
    email: account.email,
  };
}
