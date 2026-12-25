"use client";

import type { Role, Staff } from "@/lib/business";
import { request } from "@/lib/platform/request";
import { useForm } from "@/lib/platform/useForm";
import { useLoad } from "@/lib/platform/useLoad";
import { useTranslations } from "next-intl";
import { useState } from "react";
import Button from "../ui/Button";
import { ConfirmDialog } from "../ui/Dialog";
import { SelectField, TextField } from "../ui/Field";
import Notice from "../ui/Notice";
import PageHeader from "../ui/PageHeader";
import { LoadFailed, LoadingRows } from "../ui/States";
import { useToaster } from "../ui/Toaster";

const ROLES = ["helper", "manager"] as const;

const StaffPage = () => {
  const t = useTranslations("business.staff");
  const { say, sayError } = useToaster();
  const { data, error, reload } = useLoad<Staff>("manage/staff");
  const form = useForm({ email: "", role: "helper" });
  const [removing, setRemoving] = useState<Staff["members"][number] | null>(null);

  const invite = form.submit(async () => {
    const email = form.values.email.trim();
    await request("manage/staff", "POST", { email, role: form.values.role });
    form.reset({ email: "", role: form.values.role });
    say(t("sent", { email }));
    await reload();
  });

  const act = (action: () => Promise<unknown>, message?: string) =>
    action()
      .then(async () => {
        if (message) say(message);
        await reload();
      })
      .catch(sayError);

  return (
    <div className="max-w-2xl">
      <PageHeader title={t("title")} />
      {/* Only the owner may load the team, and so invite people to it. */}
      {data && (
        <form method="post" onSubmit={invite} noValidate className="panel mb-5 flex flex-col gap-4 p-5">
          <h2 className="display text-3xl">{t("invite")}</h2>
          <TextField label={t("email")} type="email" autoComplete="off" value={form.values.email} onChange={(email) => form.set({ email })} error={form.fields.email} />
          <SelectField label={t("role")} value={form.values.role} onChange={(role) => form.set({ role })} hint={t(`explain_${form.values.role as "helper" | "manager"}`)}>
            {ROLES.map((role) => <option key={role} value={role}>{t(`role_${role}`)}</option>)}
          </SelectField>
          {form.error && <Notice tone="error">{form.error}</Notice>}
          <div><Button type="submit" busy={form.busy}>{t("send")}</Button></div>
        </form>
      )}

      {error ? (
        <LoadFailed error={error} onRetry={reload} />
      ) : !data ? (
        <div className="panel"><LoadingRows rows={3} /></div>
      ) : (
        <>
          <section className="panel p-5">
            <h2 className="display text-3xl">{t("people")}</h2>
            {!data.members.length && <p className="mt-2 text-(--muted-ink)">{t("nobody")}</p>}
            <ul className="mt-2 divide-y divide-(--line)">
              {data.members.map((member) => (
                <li key={member.id} className="flex flex-wrap items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold [overflow-wrap:anywhere]">{member.name}</p>
                    <p className="text-[0.9375rem] text-(--muted-ink) [overflow-wrap:anywhere]">{member.email}</p>
                  </div>
                  <select
                    aria-label={t("roleOf", { name: member.name })}
                    className="control w-auto!"
                    value={member.role}
                    onChange={(e) => act(() => request(`manage/staff/${member.id}`, "PATCH", { role: e.target.value as Role }), t("roleSaved"))}
                  >
                    {ROLES.map((role) => <option key={role} value={role}>{t(`role_${role}`)}</option>)}
                  </select>
                  <Button variant="quiet" className="text-(--tomato)" onClick={() => setRemoving(member)}>{t("remove")}</Button>
                </li>
              ))}
            </ul>
          </section>
          {data.invitations.length > 0 && (
            <section className="panel mt-5 p-5">
              <h2 className="text-lg font-bold">{t("waiting")}</h2>
              <ul className="mt-2 divide-y divide-(--line)">
                {data.invitations.map((invitation) => (
                  <li key={invitation.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
                    <span className="[overflow-wrap:anywhere]">{invitation.email} · {t(`role_${invitation.role}`)}</span>
                    <Button variant="quiet" onClick={() => act(() => request(`manage/staff/invitations/${invitation.id}`, "DELETE"))}>{t("withdraw")}</Button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
      <ConfirmDialog
        open={removing !== null}
        onClose={() => setRemoving(null)}
        danger
        title={t("removeTitle", { name: removing?.name ?? "" })}
        description={t("removeText")}
        confirmLabel={t("remove")}
        onConfirm={async () => {
          await request(`manage/staff/${removing?.id}`, "DELETE");
          await reload();
        }}
      />
    </div>
  );
};

export default StaffPage;
