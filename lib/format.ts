import type { OrderStatus, PaymentMethod } from "./types";

export const TAX_RATE = 0.05;

const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export function inr(value: number): string {
  return inrFormatter.format(Math.round(value));
}

export function computeBill(
  subtotal: number,
  taxRate: number = TAX_RATE,
  serviceChargeRate = 0,
) {
  const base = Math.round(subtotal);
  const tax = Math.round(base * taxRate);
  const serviceCharge = Math.round(base * serviceChargeRate);
  return { subtotal: base, tax, serviceCharge, total: base + tax + serviceCharge };
}

export function clock(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

export function timeAgo(iso: string): string {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (seconds < 45) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  return `${hours} hr ago`;
}

export function minutesSince(iso: string): number {
  return Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
}

export const STATUS_FLOW: OrderStatus[] = ["received", "accepted", "preparing", "ready", "served"];

export const STATUS_META: Record<
  OrderStatus,
  { label: string; customer: string; short: string; tone: "brand" | "good" | "muted" | "bad" }
> = {
  received: {
    label: "New order",
    customer: "Order sent to the kitchen",
    short: "Received",
    tone: "brand",
  },
  accepted: {
    label: "Accepted",
    customer: "The kitchen has accepted your order",
    short: "Accepted",
    tone: "brand",
  },
  preparing: {
    label: "Preparing",
    customer: "Your food is being prepared",
    short: "Preparing",
    tone: "brand",
  },
  ready: {
    label: "Ready",
    customer: "Ready — your server is on the way",
    short: "Ready",
    tone: "good",
  },
  served: {
    label: "Served",
    customer: "Served. Enjoy your meal!",
    short: "Served",
    tone: "good",
  },
  cancelled: {
    label: "Cancelled",
    customer: "This order was cancelled",
    short: "Cancelled",
    tone: "bad",
  },
};

export function paymentLabel(method: PaymentMethod | null, status: string): string {
  if (status === "paid" && method === "cash") return "Cash · paid";
  if (status === "paid" && method === "upi") return "UPI · paid";
  if (!method) return "Bill open · pay at the end";
  if (method === "cash") return "Cash · awaiting bill";
  return "UPI · awaiting bill";
}

export function isOpenNow(opensAt: string, closesAt: string): boolean {
  const now = new Date();
  const minutes = now.getHours() * 60 + now.getMinutes();
  const [oh, om] = opensAt.split(":").map(Number);
  const [ch, cm] = closesAt.split(":").map(Number);
  return minutes >= oh * 60 + om && minutes <= ch * 60 + cm;
}
