import { useTranslations } from "next-intl";

/** A whole page with one thing to say: empty states, sign-in prompts, errors. */
const Message = ({ title, children }: { title: string; children?: React.ReactNode }) => (
  <section className="container-shop flex min-h-[55vh] flex-col items-center justify-center gap-5 py-16 text-center">
    <h1 className="sign max-w-3xl text-4xl sm:text-6xl">{title}</h1>
    {children}
  </section>
);

/** Keeps the space, and only speaks up if loading takes a while. */
export const Loading = () => {
  const t = useTranslations("shop.common");
  return (
    <div className="container-shop min-h-[60vh] py-16" role="status">
      <span className="loading-bar" aria-hidden />
      <span className="sr-only">{t("loading")}</span>
    </div>
  );
};

export default Message;
