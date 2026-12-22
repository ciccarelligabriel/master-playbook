import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

export interface EditableSlideTextProps {
  fieldKey: string;
  value: string;
  children: ReactNode;
  activeFieldKey: string | null;
  onActivateField: (fieldKey: string | null) => void;
  interactive?: boolean;
  onChangeValue?: (next: string) => void;
  multiline?: boolean;
  placeholder?: string;
  label: string;
  style?: CSSProperties;
  inputStyle?: CSSProperties;
  darkSurface?: boolean;
  stopPropagation?: boolean;
}

/**
 * Click-to-edit text region rendered directly on the 1920x1080 slide preview.
 * Keeps identical outer box structure whether interactive or static so thumbnails never shift.
 */
export function EditableSlideText({
  fieldKey,
  value,
  children,
  activeFieldKey,
  onActivateField,
  interactive = false,
  onChangeValue,
  multiline = false,
  placeholder,
  label,
  style,
  inputStyle,
  darkSurface = false,
  stopPropagation = true,
}: EditableSlideTextProps) {
  const [hovered, setHovered] = useState(false);
  const initialValueRef = useRef<string>(value);
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const isEditing = interactive && activeFieldKey === fieldKey;
  const wasEditingRef = useRef(false);

  useEffect(() => {
    if (isEditing && !wasEditingRef.current) {
      initialValueRef.current = value;
      const el = inputRef.current;
      if (el) {
        el.focus();
        const len = el.value.length;
        try {
          el.setSelectionRange(len, len);
        } catch {
          // ignore input types without selection range
        }
      }
    }
    wasEditingRef.current = isEditing;
  }, [isEditing, value]);

  if (!interactive || !onChangeValue) {
    return <div style={style}>{children}</div>;
  }

  if (isEditing) {
    const sharedEditorStyle: CSSProperties = {
      width: '100%',
      maxWidth: '100%',
      minWidth: 0,
      boxSizing: 'border-box',
      backgroundColor: darkSurface ? 'rgba(15, 23, 42, 0.94)' : 'rgba(255, 255, 255, 0.98)',
      color: darkSurface ? '#F8FAFC' : '#0F172A',
      border: '3px solid #38BDF8',
      borderRadius: 10,
      padding: multiline ? '10px 14px' : '4px 12px',
      outline: 'none',
      boxShadow: '0 0 0 6px rgba(56, 189, 248, 0.24)',
      textTransform: 'none',
      letterSpacing: 'normal',
      ...inputStyle,
    };

    const handleKeyDown = (
      e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>,
    ) => {
      e.stopPropagation();
      if (e.key === 'Escape') {
        e.preventDefault();
        onChangeValue(initialValueRef.current);
        onActivateField(null);
        return;
      }
      if (!multiline && e.key === 'Enter') {
        e.preventDefault();
        onActivateField(null);
        return;
      }
      if (multiline && e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        onActivateField(null);
      }
    };

    return (
      <div
        style={{
          position: 'relative',
          ...style,
        }}
        onClick={(e) => {
          if (stopPropagation) e.stopPropagation();
        }}
      >
        {multiline ? (
          <textarea
            ref={(node) => {
              inputRef.current = node;
            }}
            data-inline-editor={fieldKey}
            aria-label={`Edit ${label}`}
            value={value}
            placeholder={placeholder}
            rows={Math.max(3, Math.min(10, value.split('\n').length + 1))}
            onChange={(e) => onChangeValue(e.target.value)}
            onBlur={() => onActivateField(null)}
            onKeyDown={handleKeyDown}
            style={{
              ...sharedEditorStyle,
              minHeight: '100%',
              resize: 'none',
              display: 'block',
            }}
          />
        ) : (
          <input
            ref={(node) => {
              inputRef.current = node;
            }}
            data-inline-editor={fieldKey}
            type="text"
            aria-label={`Edit ${label}`}
            value={value}
            placeholder={placeholder}
            onChange={(e) => onChangeValue(e.target.value)}
            onBlur={() => onActivateField(null)}
            onKeyDown={handleKeyDown}
            style={{
              ...sharedEditorStyle,
              display: 'block',
            }}
          />
        )}
      </div>
    );
  }

  return (
    <div
      data-editable-field={fieldKey}
      title={`Click to edit ${label}`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={(e) => {
        if (stopPropagation) e.stopPropagation();
        initialValueRef.current = value;
        onActivateField(fieldKey);
      }}
      style={{
        cursor: 'text',
        borderRadius: 8,
        outline: hovered ? '3px dashed rgba(56, 189, 248, 0.9)' : '3px dashed transparent',
        outlineOffset: 4,
        backgroundColor: hovered
          ? darkSurface
            ? 'rgba(56, 189, 248, 0.14)'
            : 'rgba(56, 189, 248, 0.08)'
          : undefined,
        transition: 'outline-color 120ms ease, background-color 120ms ease',
        ...style,
      }}
    >
      {children}
    </div>
  );
}
