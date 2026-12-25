interface Props {
  title: string;
  children: React.ReactNode;
}

/** A page for when there's nothing to sell: a big swing tag in the shop's colour, with nothing on the end of it. */
const SwingTag = ({ title, children }: Props) => (
  <section className="container-shop grid items-center gap-x-16 gap-y-10 overflow-hidden pt-10 pb-16 lg:min-h-[70vh] lg:grid-cols-[1.2fr_1fr] lg:py-16">
    <div className="relative mx-auto w-full max-w-xl origin-top-left animate-[swing_1.8s_ease-out] pt-10 pl-6 lg:mx-0">
      <svg viewBox="0 0 120 120" className="absolute top-0 left-0 size-28 text-ink sm:size-32" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <path d="M2 2 C 20 60, 44 40, 66 84 M2 2 C 6 40, 40 80, 66 84" />
      </svg>
      <div className="tag-shape flex min-h-64 -rotate-2 flex-col justify-end bg-brand px-8 pt-28 pb-9 text-on-brand sm:min-h-80 sm:px-12 sm:pb-12">
        <h1 className="sign text-4xl sm:text-6xl">{title}</h1>
      </div>
    </div>
    <div className="flex flex-col items-start gap-5">{children}</div>
  </section>
);

export default SwingTag;
