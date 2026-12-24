import React, { useId } from "react";

interface Props extends React.ComponentProps<"input"> {
  label: string;
  error?: string;
}

const Field = ({ label, error, ...props }: Props) => {
  const id = useId();
  return (
    <div className="flex flex-col gap-1 w-full">
      <label htmlFor={id} className="text-sm font-medium text-gray-800">{label}</label>
      <input
        id={id}
        className="field"
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : undefined}
        {...props}
      />
      {error && <p id={`${id}-error`} className="text-sm text-red-600">{error}</p>}
    </div>
  );
};

export default Field;
