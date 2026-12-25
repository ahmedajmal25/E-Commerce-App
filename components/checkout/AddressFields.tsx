import Field, { TextArea } from "@/components/form/Field";
import type { User } from "@/lib/types";

const AddressFields = ({ user, errors }: { user: User | null; errors: Record<string, string> }) => (
  <>
    <fieldset className="space-y-4">
      <legend className="mb-4 text-xl font-semibold">Contact</legend>
      <Field
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        defaultValue={user?.email}
        hint="We'll send your confirmation and delivery updates here."
        maxLength={254}
        required
        error={errors.email}
      />
    </fieldset>
    <fieldset className="grid grid-cols-6 gap-4">
      <legend className="mb-4 text-xl font-semibold">Delivery address</legend>
      <Field
        label="Full name"
        name="full_name"
        autoComplete="name"
        defaultValue={[user?.first_name, user?.last_name].filter(Boolean).join(" ")}
        maxLength={150}
        required
        error={errors.full_name}
        className="col-span-6"
      />
      <Field label="Street address" name="address" autoComplete="street-address" maxLength={250} required error={errors.address} className="col-span-6" />
      <Field label="Postal code" name="postal_code" autoComplete="postal-code" maxLength={20} required error={errors.postal_code} className="col-span-3 sm:col-span-2" />
      <Field label="City" name="city" autoComplete="address-level2" maxLength={100} required error={errors.city} className="col-span-3 sm:col-span-4" />
      <Field label="Country" name="country" autoComplete="country-name" maxLength={100} required error={errors.country} className="col-span-6" />
      <TextArea label="Note for the shop" name="note" maxLength={500} error={errors.note} className="col-span-6" />
    </fieldset>
  </>
);

export default AddressFields;
