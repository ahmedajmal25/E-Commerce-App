import {
  CreditCard,
  House,
  type LucideIcon,
  Package,
  ReceiptText,
  Settings,
  Star,
  Tag,
  WalletCards,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  Icon: LucideIcon;
}

export const NAV: NavItem[] = [
  { href: "/dashboard", label: "Overview", Icon: House },
  { href: "/dashboard/orders", label: "Orders", Icon: ReceiptText },
  { href: "/dashboard/products", label: "Products", Icon: Package },
  { href: "/dashboard/discounts", label: "Discounts", Icon: Tag },
  { href: "/dashboard/reviews", label: "Reviews", Icon: Star },
  { href: "/dashboard/settings", label: "Settings", Icon: Settings },
  { href: "/dashboard/payments", label: "Payments", Icon: CreditCard },
  { href: "/dashboard/billing", label: "Billing", Icon: WalletCards },
];

/** The phone's bottom bar has room for these; the rest is under "More". */
export const MAIN_NAV = NAV.slice(0, 3);
export const MORE_NAV = NAV.slice(3);

export function isCurrent(href: string, pathname: string) {
  return href === "/dashboard" ? pathname === href : pathname.startsWith(href);
}
