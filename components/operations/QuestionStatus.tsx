import { useTranslations } from "next-intl";
import Badge from "../platform/ui/Badge";
import type { Question } from "./types";

const TONES = { waiting: "todo", answered: "good", closed: "plain" } as const;

const QuestionStatus = ({ status }: { status: Question["status"] }) => {
  const t = useTranslations("operations.status");
  return <Badge tone={TONES[status]}>{t(status)}</Badge>;
};

export default QuestionStatus;
