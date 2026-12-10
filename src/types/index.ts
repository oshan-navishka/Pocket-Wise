export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  budget: number;
  photoURL?: string;
  createdAt?: Date;
}

export interface Expense {
  id: string;
  uid: string;
  title: string;
  amount: number;
  category: string;
  createdAt: Date;
}

export type NewExpense = Omit<Expense, "id">;
export type ExpenseUpdate = Partial<Omit<Expense, "id" | "uid">>;

export interface ScannedItem {
  key: string;
  name: string;
  amount: number;
  quantity?: number;
  category: string;
  categoryConfident: boolean;
}

export interface BillScanResult {
  merchant?: string;
  date?: string;
  items: ScannedItem[];
  subtotal?: number;
  tax?: number;
  discount?: number;
  total?: number;
  rawText?: string;
}

export interface ScanBillRequest {
  imageBase64: string;
  availableCategories: string[];
}

export interface ScanBillResponse {
  success: true;
  result: BillScanResult;
}

export interface ScanBillError {
  success: false;
  error: string;
}

export interface PaysheetScanResult {
  netSalary: number;
  grossSalary?: number;
  totalDeductions?: number;
  employer?: string;
  payPeriod?: string;
}
