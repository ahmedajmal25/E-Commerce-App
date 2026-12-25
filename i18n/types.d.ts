import type { Language } from "@/lib/languages";
import type aftersales from "../messages/en/aftersales.json";
import type business from "../messages/en/business.json";
import type operations from "../messages/en/operations.json";
import type platform from "../messages/en/platform.json";
import type shop from "../messages/en/shop.json";

// Makes TypeScript check every message key that the code asks for.
declare module "next-intl" {
  interface AppConfig {
    Locale: Language;
    Messages: {
      shop: typeof shop;
      platform: typeof platform;
      aftersales: typeof aftersales;
      business: typeof business;
      operations: typeof operations;
    };
  }
}
