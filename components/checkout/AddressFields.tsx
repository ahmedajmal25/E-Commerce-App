import Field, { Select, TextArea } from "@/components/form/Field";
import { useCountryName } from "@/components/store/formats";
import type { Shop, User } from "@/lib/types";
import { useTranslations } from "next-intl";

interface Props {
  shop: Shop;
  user: User | null;
  errors: Record<string, string>;
  pickup: boolean;
  onPickupChange: (pickup: boolean) => void;
  country: string;
  onCountryChange: (country: string) => void;
}

const AddressFields = ({ shop, user, errors, pickup, onPickupChange, country, onCountryChange }: Props) => {
  const t = useTranslations("shop");
  const countryName = useCountryName();
  return (
    <>
      <fieldset className="space-y-4">
        <legend className="mb-4 text-xl font-semibold tracking-tight">{t("checkout.contact")}</legend>
        <Field
          label={t("common.email")}
          name="email"
          type="email"
          autoComplete="email"
          defaultValue={user?.email}
          hint={t("checkout.emailHint")}
          maxLength={254}
          required
          error={errors.email}
        />
        <Field
          label={t("checkout.phone")}
          name="phone"
          type="tel"
          autoComplete="tel"
          hint={t("checkout.phoneHint")}
          maxLength={40}
          error={errors.phone}
        />
      </fieldset>
      {shop.offers_pickup && (
        <fieldset>
          <legend className="mb-4 text-xl font-semibold tracking-tight">{t("checkout.how")}</legend>
          <div className="divide-y divide-line overflow-hidden rounded-card border border-edge">
            {[false, true].map((collect) => (
              <label key={String(collect)} className="flex gap-3 p-4 has-checked:bg-brand-soft">
                <input
                  type="radio"
                  name="method_of_delivery"
                  checked={pickup === collect}
                  onChange={() => onPickupChange(collect)}
                  className="mt-0.5 size-5 shrink-0 accent-ink"
                />
                <span className="min-w-0">
                  <span className="block font-medium">{collect ? t("checkout.collect") : t("checkout.deliver")}</span>
                  {collect && <span className="block break-words text-ink-soft">{shop.pickup_address}</span>}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <fieldset className="grid grid-cols-6 gap-4">
        <legend className="mb-4 text-xl font-semibold tracking-tight">
          {pickup ? t("checkout.who") : t("checkout.address")}
        </legend>
        <Field
          label={t("checkout.fullName")}
          name="full_name"
          autoComplete="name"
          defaultValue={[user?.first_name, user?.last_name].filter(Boolean).join(" ")}
          maxLength={150}
          required
          error={errors.full_name}
          className="col-span-6"
        />
        {!pickup && (
          <>
            <Field label={t("checkout.street")} name="address" autoComplete="street-address" maxLength={250} required error={errors.address} className="col-span-6" />
            <Field label={t("checkout.postalCode")} name="postal_code" autoComplete="postal-code" maxLength={20} required error={errors.postal_code} className="col-span-3 sm:col-span-2" />
            <Field label={t("checkout.city")} name="city" autoComplete="address-level2" maxLength={100} required error={errors.city} className="col-span-3 sm:col-span-4" />
            {shop.ships_to.length > 1 ? (
              <Select
                label={t("checkout.country")}
                name="country"
                autoComplete="country"
                value={country}
                onChange={(event) => onCountryChange(event.target.value)}
                required
                error={errors.country}
                className="col-span-6"
              >
                {shop.ships_to.map((code) => (
                  <option key={code} value={code}>{countryName(code)}</option>
                ))}
              </Select>
            ) : (
              <p className="col-span-6">
                <input type="hidden" name="country" value={country} />
                {t("checkout.onlyTo", { country: countryName(country) })}
              </p>
            )}
          </>
        )}
        <TextArea label={t("checkout.note")} name="note" maxLength={500} error={errors.note} className="col-span-6" />
      </fieldset>
    </>
  );
};

export default AddressFields;
