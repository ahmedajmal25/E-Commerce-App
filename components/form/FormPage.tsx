interface Props {
  title: string;
  text?: React.ReactNode;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
  /** The fields. */
  children: React.ReactNode;
  /** Below the form, such as a link to sign up instead. */
  footer?: React.ReactNode;
}

/** A page that is one short form. */
const FormPage = ({ title, text, onSubmit, children, footer }: Props) => (
  <section className="container-shop pt-10 lg:pt-16">
    <div className="mx-auto max-w-md">
      <h1 className="sign text-3xl sm:text-5xl">{title}</h1>
      {text && <p className="mt-3 text-lg">{text}</p>}
      {/* method="post" keeps passwords out of the address bar if scripts haven't loaded. */}
      <form method="post" onSubmit={onSubmit} className="mt-8 flex flex-col gap-5">{children}</form>
      {footer && <div className="mt-8 border-t border-line pt-5">{footer}</div>}
    </div>
  </section>
);

export default FormPage;
