type FieldErrorProps = {
  /** Referenced by the field's aria-describedby. */
  id: string;
  message?: string;
  /** Override for forms that keep the paragraph when the message is empty. */
  show?: boolean;
};

export function FieldError({
  id,
  message,
  show = Boolean(message),
}: FieldErrorProps) {
  if (!show) {
    return null;
  }
  return (
    <p id={id} className="text-sm text-destructive">
      {message}
    </p>
  );
}
