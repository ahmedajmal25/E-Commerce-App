"use client";

import { useTranslations } from "next-intl";
import PageHeader from "../../platform/ui/PageHeader";
import Paged from "../Paged";
import type { LogEntry } from "../types";
import LogList from "./LogList";

const LogPage = () => {
  const t = useTranslations("operations.log");
  return (
    <>
      <PageHeader title={t("title")} />
      <p className="mb-4 text-(--muted-ink)">{t("note")}</p>
      <Paged<LogEntry> path="admin/log" empty={t("none")}>
        {(entries) => <LogList entries={entries} showShop />}
      </Paged>
    </>
  );
};

export default LogPage;
