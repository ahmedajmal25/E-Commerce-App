import type { FormEvent, ReactNode } from "react";
import Button from "../ui/Button";
import Notice from "../ui/Notice";

interface Props {
  id: string;
  title: string;
  form: {
    save: (event: FormEvent<HTMLFormElement>) => void;
    busy: boolean;
    error: string;
    dirty: boolean;
  };
  children: ReactNode;
}

/** One card of settings that is saved by itself. */
const SettingsSection = ({ id, title, form, children }: Props) => (
  <section id={id} aria-labelledby={`${id}-title`} className="panel scroll-mt-4 p-5 sm:p-7">
    <h2 id={`${id}-title`} className="display mb-5 text-3xl">{title}</h2>
    <form method="post" onSubmit={form.save} noValidate className="flex flex-col gap-5">
      {children}
      {form.error && <Notice tone="error">{form.error}</Notice>}
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" busy={form.busy} disabled={!form.dirty}>Save changes</Button>
        {form.dirty && !form.busy && <span className="text-(--muted-ink)">Not saved yet</span>}
      </div>
    </form>
  </section>
);

export default SettingsSection;
