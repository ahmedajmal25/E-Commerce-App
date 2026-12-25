import SettingsPage from "@/components/platform/settings/SettingsPage";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Settings" };

export default function Page() {
  return <SettingsPage />;
}
