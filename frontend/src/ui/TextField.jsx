import { useId } from "react";

const BASE_CLASSES = {
  sm: "w-full py-2.5 px-3 rounded-ate-sm border-[1.5px] border-ate-border text-ate-sm box-border outline-none bg-ate-bg-input text-ate-text-primary placeholder:text-ate-text-hint transition-colors",
  md: "w-full py-3 px-3.5 rounded-ate-md border-[1.5px] border-ate-border text-ate-sm box-border outline-none bg-ate-bg-input text-ate-text-primary placeholder:text-ate-text-hint transition-colors",
};

const FOCUS_CLASSES = {
  sm: "focus:border-ate-border-strong",
  md: "focus:border-ate-border-strong",
};

export const getInputClasses = ({ variant = "sm", error, className = "" }) => {
  const base = BASE_CLASSES[variant] || BASE_CLASSES.sm;
  const focus = error ? "" : FOCUS_CLASSES[variant] || "";
  return `${base} ${focus} ${error ? "border-ate-red" : ""} ${className}`
    .replace(/\s+/g, " ")
    .trim();
};

const TextField = ({
  label,
  type = "text",
  error,
  variant = "sm",
  multiline = false,
  rows = 2,
  className = "",
  labelClassName = "",
  ...props
}) => {
  const inputId = useId();
  const errorId = error ? `${inputId}-error` : undefined;
  const cls = getInputClasses({ variant, error, className });
  const labelClass = labelClassName || "text-ate-xs font-semibold text-ate-text-secondary";
  const Tag = multiline ? "textarea" : "input";

  return (
    <div className="flex flex-col gap-1">
      {label != null && label !== "" && (
        <label htmlFor={inputId} className={labelClass}>
          {label}
        </label>
      )}
      <Tag
        id={inputId}
        type={multiline ? undefined : type}
        rows={multiline ? rows : undefined}
        aria-describedby={errorId}
        aria-invalid={!!error}
        className={cls}
        {...props}
      />
      {error && (
        <span id={errorId} className="text-ate-xs text-ate-red pl-1">
          {error}
        </span>
      )}
    </div>
  );
};

export default TextField;