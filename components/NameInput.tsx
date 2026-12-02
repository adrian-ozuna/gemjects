import { useState } from 'react';

interface Props {
  initial?: string;
  placeholder?: string;
  className?: string;
  onSubmit: (name: string) => void;
  onCancel: () => void;
  /** Why a name can't be used, or null if it can. Checked on Enter. */
  validate?: (name: string) => string | null;
}

/**
 * Inline text field for naming a project. Enter saves, Escape or blur cancels.
 * A name `validate` rejects isn't saved: the field stays open, marked invalid.
 */
export function NameInput({
  initial = '',
  placeholder = 'Project name',
  className,
  onSubmit,
  onCancel,
  validate,
}: Props) {
  const [value, setValue] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  return (
    <input
      className={error ? `${className ?? ''} invalid gemjects-input-invalid` : className}
      title={error ?? undefined}
      aria-invalid={!!error}
      autoFocus
      value={value}
      placeholder={placeholder}
      aria-label={placeholder}
      maxLength={80}
      onChange={(e) => {
        setValue(e.target.value);
        setError(null);
        e.target.setCustomValidity('');
      }}
      onFocus={(e) => e.target.select()}
      onClick={(e) => e.stopPropagation()}
      onBlur={onCancel}
      onKeyDown={(e) => {
        // Keep Gemini's global keyboard shortcuts from firing while typing.
        e.stopPropagation();
        if (e.key === 'Enter') {
          const name = value.trim();
          if (!name) return onCancel();
          const problem = validate?.(name) ?? null;
          if (problem) {
            // The browser's own bubble says why, right at the field.
            e.currentTarget.setCustomValidity(problem);
            e.currentTarget.reportValidity();
            setError(problem);
          } else {
            onSubmit(name);
          }
        } else if (e.key === 'Escape') {
          onCancel();
        }
      }}
    />
  );
}
