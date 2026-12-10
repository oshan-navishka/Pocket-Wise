import {
    addDoc,
    collection,
    deleteDoc,
    doc,
    getDocs,
    onSnapshot,
    query,
    updateDoc,
    where,
    type Unsubscribe,
} from "firebase/firestore";
import type { Expense, ExpenseUpdate, NewExpense } from "../types";
import { docToExpense } from "./converters";
import { db } from "./firebase";

const expensesRef = (uid: string) =>
  query(collection(db, "expenses"), where("uid", "==", uid));

export function subscribeToExpenses(
  uid: string,
  callback: (expenses: Expense[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  return onSnapshot(
    expensesRef(uid),
    (snapshot) => {
      const items = snapshot.docs
        .map(docToExpense)
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      callback(items);
    },
    (error) => onError?.(error)
  );
}

export async function fetchExpenses(uid: string): Promise<Expense[]> {
  const snapshot = await getDocs(expensesRef(uid));
  return snapshot.docs
    .map(docToExpense)
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

export async function addExpense(expense: NewExpense): Promise<void> {
  await addDoc(collection(db, "expenses"), {
    ...expense,
    createdAt: expense.createdAt ?? new Date(),
  });
}

export async function updateExpense(
  id: string,
  updates: ExpenseUpdate
): Promise<void> {
  await updateDoc(doc(db, "expenses", id), { ...updates });
}

export async function deleteExpense(id: string): Promise<void> {
  await deleteDoc(doc(db, "expenses", id));
}
