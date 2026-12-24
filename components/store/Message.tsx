/** A centred page message: empty states, sign-in prompts, errors. */
const Message = ({ title, children }: { title: string; children?: React.ReactNode }) => (
  <section className="px-6 py-16 text-center main-max-width mx-auto min-h-[50vh] flex flex-col items-center justify-center gap-6">
    <h1 className="text-3xl font-bold text-gray-900 leading-tight md:text-4xl">{title}</h1>
    {children}
  </section>
);

export default Message;
