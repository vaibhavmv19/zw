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

export interface OrderItem {
  id: string;
  orderId: string;
  menuItemId: string;
  name: string;
  price: number;
  qty: number;
  notes: string;
}

export interface PaymentAttempt {
  id: string;
  orderId: string;
  method: PaymentMethod;
  provider: string;
  status: "pending" | "succeeded" | "failed";
  reference: string | null;
  simulated: boolean;
  at: string;
}

export interface StatusEvent {
  status: OrderStatus;
  at: string;
}

export interface Order {
  id: string;
  code: string;
  restaurantId: string;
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
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  createdAt: string;
  updatedAt: string;
  statusHistory: StatusEvent[];
}

export interface Db {
  restaurants: Restaurant[];
  memberships: Membership[];
  diningTables: DiningTable[];
  categories: Category[];
  menuItems: MenuItem[];
  orders: Order[];
  orderItems: OrderItem[];
  paymentAttempts: PaymentAttempt[];
}

export interface OrderDetail extends Order {
  items: OrderItem[];
  payment: PaymentAttempt | null;
}
