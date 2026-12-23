import { forwardRef, type InputHTMLAttributes } from "react";

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
};

export const Field = forwardRef<HTMLInputElement, FieldProps>(
  function Field({ label, error, className = "", id, name, ...rest }, ref) {
    const fieldId = id ?? name;
    return (
      <label htmlFor={fieldId} className="block">
        <span className="mb-1 block text-sm font-medium text-neutral-800 dark:text-neutral-200">
          {label}
        </span>
        <input
          id={fieldId}
          name={name}
          ref={ref}
          className={[
            "w-full rounded-xl border bg-white px-4 py-3 text-base outline-none transition",
            "dark:bg-neutral-900",
            "placeholder:text-neutral-400",
            error
              ? "border-red-500 focus:ring-2 focus:ring-red-500/40"
              : "border-neutral-300 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 dark:border-neutral-700",
            className,
          ].join(" ")}
          aria-invalid={!!error}
          aria-describedby={error ? `${fieldId}-error` : undefined}
          {...rest}
        />
        {error && (
          <span
            id={`${fieldId}-error`}
            className="mt-1 block text-sm text-red-600 dark:text-red-400"
          >
            {error}
          </span>
        )}
      </label>
    );
  }
);
