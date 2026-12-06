export type Veg = "veg" | "nonveg";

export type OrderStatus =
  | "received"
  | "accepted"
  | "preparing"
  | "ready"
  | "served"
  | "cancelled";

export type PaymentMethod = "upi" | "cash";
export type PaymentStatus = "paid" | "pending" | "refunded";

export type SessionStatus = "open" | "closed";
export type SessionClosedReason = "paid" | "abandoned" | "staff";

export type BillStatus = "open" | "locked" | "awaiting_cash" | "paid" | "void";

export interface Restaurant {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  cuisine: string[];
  area: string;
  city: string;
  address: string;
  phone: string;
  rating: number;
  ratingCount: number;
  costForTwo: number;
  heroImage: string;
  opensAt: string;
  closesAt: string;
  staffPin: string;
  /** GST applied to the food subtotal, e.g. 0.05 for 5%. */
  taxRate: number;
  /** Optional service charge on the food subtotal, shown as its own bill line. */
  serviceChargeRate: number;
}

export interface Membership {
  id: string;
  restaurantId: string;
  name: string;
  email: string;
  role: "owner" | "kitchen";
}

export interface DiningTable {
  id: string;
  restaurantId: string;
  code: string;
  zone: string;
  seats: number;
}

export interface Category {
  id: string;
  restaurantId: string;
  name: string;
  sortOrder: number;
}

export interface MenuItem {
  id: string;
  restaurantId: string;
  categoryId: string;
  name: string;
  description: string;
  price: number;
  image: string;
  veg: Veg;
  bestseller: boolean;
  available: boolean;
  sortOrder: number;
  serves: string;
}

/**
 * A dining session for one table. The NFC tag URL is permanent; this record (and its
 * rotating token) is what expires and is invalidated when the table is closed.
 */
export interface TableSession {
  id: string;
  restaurantId: string;
  tableId: string;
  tableCode: string;
  tableLabel: string;
  /** Temporary bearer token handed to the guest browser. Never accepted once invalidated. */
  token: string;
  status: SessionStatus;
  createdAt: string;
  lastActivityAt: string;
  expiresAt: string;
  closedAt: string | null;
  closedReason: SessionClosedReason | null;
  /** Set when the session closes: the token stays readable for the receipt, never usable. */
  invalidatedAt: string | null;
}

export interface OrderItem {
  id: string;
  orderId: string;
  menuItemId: string;
  name: string;
  price: number;
  qty: number;
  notes: string;
}

export interface StatusEvent {
  status: OrderStatus;
  at: string;
}

export interface Order {
  id: string;
  code: string;
  restaurantId: string;
  sessionId: string;
  billId: string | null;
  tableId: string;
  tableCode: string;
  tableLabel: string;
  guestName: string;
  guestPhone: string;
  notes: string;
  status: OrderStatus;
  subtotal: number;
  tax: number;
  total: number;
  /** Null until the combined bill is paid. */
  paymentMethod: PaymentMethod | null;
  paymentStatus: PaymentStatus;
  createdAt: string;
  updatedAt: string;
  statusHistory: StatusEvent[];
}

export interface BillLine {
  orderId: string;
  orderCode: string;
  menuItemId: string;
  name: string;
  price: number;
  qty: number;
  notes: string;
}

export interface BillTip {
  amount: number;
  staffName: string;
  at: string | null;
}

export interface BillPayment {
  method: PaymentMethod;
  provider: string;
  reference: string;
  simulated: boolean;
  at: string;
}

export interface BillWhatsapp {
  phone: string;
  consent: boolean;
  /** Receipt delivery is not wired to a WhatsApp provider yet; never claims otherwise. */
  status: "not_configured";
  savedAt: string | null;
}

export interface Bill {
  id: string;
  code: string;
  restaurantId: string;
  sessionId: string;
  tableId: string;
  tableCode: string;
  orderIds: string[];
  lines: BillLine[];
  subtotal: number;
  tax: number;
  serviceCharge: number;
  tip: number;
  total: number;
  taxRate: number;
  serviceChargeRate: number;
  status: BillStatus;
  createdAt: string;
  updatedAt: string;
  paidAt: string | null;
  voidReason: string | null;
  payment: BillPayment | null;
  tipEntry: BillTip | null;
  whatsapp: BillWhatsapp;
}

export interface PaymentAttempt {
  id: string;
  billId: string;
  method: PaymentMethod;
  provider: string;
  status: "pending" | "succeeded" | "failed";
  reference: string | null;
  simulated: boolean;
  at: string;
  /** Client-supplied key so a retried callback cannot charge twice. */
  idempotencyKey: string;
  failureReason: string | null;
}

export interface AuditEvent {
  id: string;
  restaurantId: string;
  actor: string;
  action: string;
  target: string;
  detail: string;
  at: string;
}

export interface Db {
  restaurants: Restaurant[];
  memberships: Membership[];
  diningTables: DiningTable[];
  tableSessions: TableSession[];
  categories: Category[];
  menuItems: MenuItem[];
  orders: Order[];
  orderItems: OrderItem[];
  bills: Bill[];
  paymentAttempts: PaymentAttempt[];
  auditLogs: AuditEvent[];
}

export interface OrderDetail extends Order {
  items: OrderItem[];
  /** Latest payment attempt on the combined bill, if one exists. */
  payment: PaymentAttempt | null;
}
