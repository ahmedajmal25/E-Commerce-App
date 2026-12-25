import {
  CreditCard,
  House,
  type LucideIcon,
  Package,
  ReceiptText,
  Star,
  Store,
  Tag,
  Undo2,
  WalletCards,
} from "lucide-react";
import type { Messages } from "next-intl";

export interface NavItem {
  href: string;
  /** Its name is platform.nav.items.<id> in the messages. */
  id: keyof Messages["platform"]["nav"]["items"];
  Icon: LucideIcon;
}

/** The three areas of the dashboard. */
export const MAIN_NAV: NavItem[] = [
  { href: "/dashboard/orders", id: "orders", Icon: ReceiptText },
  { href: "/dashboard/products", id: "products", Icon: Package },
  { href: "/dashboard/settings", id: "myShop", Icon: Store },
];

/** Everything else. A new page goes into one of these groups. */
export const MORE_GROUPS: { id: keyof Messages["platform"]["nav"]["groups"]; items: NavItem[] }[] = [
  { id: "shop", items: [{ href: "/dashboard", id: "overview", Icon: House }] },
  {
    id: "selling",
    items: [
      { href: "/dashboard/returns", id: "returns", Icon: Undo2 },
      { href: "/dashboard/discounts", id: "discounts", Icon: Tag },
      { href: "/dashboard/reviews", id: "reviews", Icon: Star },
    ],
  },
  {
    id: "money",
    items: [
      { href: "/dashboard/payments", id: "payments", Icon: CreditCard },
      { href: "/dashboard/billing", id: "billing", Icon: WalletCards },
    ],
  },
];

export function isCurrent(href: string, pathname: string) {
  return href === "/dashboard" ? pathname === href : pathname.startsWith(href);
}
