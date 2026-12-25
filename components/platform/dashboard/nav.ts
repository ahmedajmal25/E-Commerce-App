import type { Role } from "@/lib/business";
import {
  ChartColumn,
  CreditCard,
  Boxes,
  Contact,
  CircleHelp,
  Users,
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
  /** The least powerful role that sees it. Anyone, if left out. */
  needs?: Role;
}

/** The three areas of the dashboard. */
export const MAIN_NAV: NavItem[] = [
  { href: "/dashboard/orders", id: "orders", Icon: ReceiptText },
  { href: "/dashboard/products", id: "products", Icon: Package },
  { href: "/dashboard/settings", id: "myShop", Icon: Store, needs: "manager" },
];

/** Everything else. A new page goes into one of these groups. */
export const MORE_GROUPS: { id: keyof Messages["platform"]["nav"]["groups"]; items: NavItem[] }[] = [
  {
    id: "shop",
    items: [
      { href: "/dashboard", id: "overview", Icon: House },
      { href: "/dashboard/staff", id: "staff", Icon: Users, needs: "owner" },
      { href: "/dashboard/help", id: "help", Icon: CircleHelp, needs: "manager" },
    ],
  },
  {
    id: "selling",
    items: [
      { href: "/dashboard/customers", id: "customers", Icon: Contact },
      { href: "/dashboard/stock", id: "stock", Icon: Boxes },
      { href: "/dashboard/returns", id: "returns", Icon: Undo2 },
      { href: "/dashboard/discounts", id: "discounts", Icon: Tag, needs: "manager" },
      { href: "/dashboard/reviews", id: "reviews", Icon: Star, needs: "manager" },
    ],
  },
  {
    id: "money",
    items: [
      { href: "/dashboard/reports", id: "reports", Icon: ChartColumn, needs: "manager" },
      { href: "/dashboard/payments", id: "payments", Icon: CreditCard, needs: "owner" },
      { href: "/dashboard/billing", id: "billing", Icon: WalletCards, needs: "owner" },
    ],
  },
];

export function isCurrent(href: string, pathname: string) {
  return href === "/dashboard" ? pathname === href : pathname.startsWith(href);
}
