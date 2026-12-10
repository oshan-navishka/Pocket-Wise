import {
    Timestamp,
    type DocumentData,
    type QueryDocumentSnapshot,
} from "firebase/firestore";
import type { Expense } from "../types";

export function docToExpense(
  doc: QueryDocumentSnapshot<DocumentData>
): Expense {
  const data = doc.data();
  return {
    id: doc.id,
    uid: data.uid ?? "",
    title: data.title ?? "",
    amount: Number(data.amount) || 0,
    category: data.category ?? "Other",
    createdAt:
      data.createdAt instanceof Timestamp
        ? data.createdAt.toDate()
        : new Date(),
  };
}
