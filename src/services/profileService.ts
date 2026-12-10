import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
  type User,
} from "firebase/auth";
import { doc, setDoc, updateDoc } from "firebase/firestore";
import { db } from "./firebase";

const CLOUD_NAME = process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME ?? "";
const UPLOAD_PRESET =
  process.env.EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET ?? "pocketwise_profile";

export interface ProfilePhotoInput {
  uri: string;
  base64?: string | null;
  mimeType?: string | null;
  fileName?: string | null;
  file?: File;
}

export async function uploadProfilePhoto(
  _uid: string,
  photo: ProfilePhotoInput | string
): Promise<string> {
  if (!CLOUD_NAME) {
    throw new Error(
      "Cloudinary cloud name not set. Add EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME to .env and restart Metro."
    );
  }
  if (!UPLOAD_PRESET) {
    throw new Error(
      "Cloudinary upload preset not set. Add EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET to .env and restart Metro."
    );
  }

  const asset: ProfilePhotoInput =
    typeof photo === "string" ? { uri: photo } : photo;
  const mimeType = asset.mimeType || "image/jpeg";
  const fileName = asset.fileName || "profile.jpg";

  const formData = new FormData();
  if (asset.base64) {
    formData.append("file", `data:${mimeType};base64,${asset.base64}`);
  } else if (asset.file) {
    formData.append("file", asset.file);
  } else if (asset.uri.startsWith("blob:") || asset.uri.startsWith("data:")) {
    const res = await fetch(asset.uri);
    const blob = await res.blob();
    formData.append("file", blob, fileName);
  } else {
    formData.append("file", {
      uri: asset.uri,
      type: mimeType,
      name: fileName,
    } as unknown as Blob);
  }
  formData.append("upload_preset", UPLOAD_PRESET);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`,
    { method: "POST", body: formData }
  );

  if (!response.ok) {
    const text = await response.text();
    let detail = text;
    try {
      const parsed = JSON.parse(text) as { error?: { message?: string } };
      detail = parsed.error?.message ?? text;
    } catch {
    }
    throw new Error(`Cloudinary upload failed (${response.status}): ${detail}`);
  }

  const data = (await response.json()) as { secure_url: string };
  return data.secure_url;
}

export async function savePhotoURL(uid: string, url: string): Promise<void> {
  await setDoc(doc(db, "users", uid), { photoURL: url }, { merge: true });
}

export async function updateDisplayName(
  uid: string,
  name: string
): Promise<void> {
  await updateDoc(doc(db, "users", uid), { name: name.trim() });
}

export async function changePassword(
  user: User,
  currentPassword: string,
  newPassword: string
): Promise<void> {
  if (!user.email) throw new Error("No email associated with this account.");
  const credential = EmailAuthProvider.credential(user.email, currentPassword);
  await reauthenticateWithCredential(user, credential);
  await updatePassword(user, newPassword);
}
