import type { ReactNode } from 'react';

/** A modal in the body-level host (see chatMenu.tsx), styled like Gemini's. */
export function Dialog({
  title,
  children,
  onCancel,
}: {
  title: string;
  children: ReactNode;
  onCancel: () => void;
}) {
  return (
    <div className="gemjects-dialog-scrim" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <div
        className="gemjects-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onKeyDown={(e) => {
          e.stopPropagation(); // Gemini's shortcuts stay out of the dialog.
          if (e.key === 'Escape') onCancel();
        }}
      >
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}

/** Shows `error` under a field; the field points at it with aria-describedby. */
export const FieldError = ({ id, error }: { id: string; error: string | null }) =>
  error ? (
    <p id={id} className="gemjects-dialog-error" role="alert">
      {error}
    </p>
  ) : null;
