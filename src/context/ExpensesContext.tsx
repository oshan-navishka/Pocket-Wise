import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { fetchExpenses, subscribeToExpenses } from "../services/expenseService";
import type { Expense } from "../types";
import { useAuth } from "./AuthContext";

interface ExpensesContextValue {
  expenses: Expense[];
  loading: boolean;
  error: string;
  refreshExpenses: () => Promise<void>;
}

const ExpensesContext = createContext<ExpensesContextValue>({
  expenses: [],
  loading: true,
  error: "",
  refreshExpenses: async () => {},
});

export function ExpensesProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [prevUid, setPrevUid] = useState<string | null>(null);

  const currentUid = user?.uid ?? null;
  if (currentUid !== prevUid) {
    setPrevUid(currentUid);
    if (!currentUid) {
      setExpenses([]);
      setLoading(false);
      setError("");
    } else {
      setLoading(true);
      setError("");
    }
  }

  useEffect(() => {
    if (!currentUid) return;

    const unsubscribe = subscribeToExpenses(
      currentUid,
      (items) => {
        setExpenses(items);
        setError("");
        setLoading(false);
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      }
    );
    return unsubscribe;
  }, [currentUid]);

  const refreshExpenses = useCallback(async () => {
    if (!currentUid) return;
    try {
      const items = await fetchExpenses(currentUid);
      setExpenses(items);
      setError("");
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Could not load expenses."
      );
    } finally {
      setLoading(false);
    }
  }, [currentUid]);

  return (
    <ExpensesContext.Provider
      value={{ expenses, loading, error, refreshExpenses }}
    >
      {children}
    </ExpensesContext.Provider>
  );
}

export const useExpenses = () => useContext(ExpensesContext);
