"use client";

import { readDraft, saveDraft } from "@/lib/platform/draft";
import { suggestAddress } from "@/lib/platform/paths";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import Shopfront from "../Shopfront";
import SwatchPicker from "../SwatchPicker";
import Button from "../ui/Button";
import { TextField } from "../ui/Field";

interface Props {
  host: string;
  signedIn: boolean;
  children: ReactNode;
  terms: string;
}

/** Name a shop, pick its color and watch it appear; the choices carry on to setup. */
const ShopSketch = ({ host, signedIn, children, terms }: Props) => {
  const router = useRouter();
  const [draft, setDraft] = useState({ name: "", accent: "#1f6f54" });
  useEffect(() => setDraft(readDraft()), []);

  const change = (changes: Partial<typeof draft>) => {
    const next = { ...draft, ...changes };
    setDraft(next);
    saveDraft(next);
  };

  const begin = (event: FormEvent) => {
    event.preventDefault();
    router.push(signedIn ? "/start" : "/register");
  };

  return (
    <div className="mx-auto grid max-w-6xl gap-x-12 gap-y-10 px-5 pt-8 sm:px-8 lg:grid-cols-[1fr_1.25fr]">
      <div className="lg:pb-12">
        {children}
        <form onSubmit={begin} className="mt-7 flex max-w-lg flex-col gap-5">
          <TextField
            label="What's your shop called?"
            name="name"
            value={draft.name}
            maxLength={60}
            autoComplete="off"
            placeholder="Marlow & Finch"
            onChange={(name) => change({ name })}
          />
          <SwatchPicker label="Paint it" value={draft.accent} onChange={(accent) => change({ accent })} />
          <div>
            <Button type="submit" className="min-h-14 w-full px-7 text-xl sm:w-auto">Open this shop</Button>
            <p className="mt-3">{terms}</p>
          </div>
        </form>
      </div>
      <div className="self-end px-2.5 sm:px-6">
        <Shopfront
          name={draft.name}
          accent={draft.accent}
          address={`${suggestAddress(draft.name) || "your-shop"}.${host}`}
          isOpen={draft.name.trim().length > 0}
        />
      </div>
    </div>
  );
};

export default ShopSketch;
