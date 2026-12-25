const FormError = ({ children }: { children: React.ReactNode }) =>
  children ? <p role="alert" className="text-problem">{children}</p> : null;

export default FormError;
