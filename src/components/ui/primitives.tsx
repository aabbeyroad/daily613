import { useEffect, useId, useRef, useState } from 'react';
import type { ButtonHTMLAttributes, HTMLAttributes, InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, X } from 'lucide-react';

function cx(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(' ');
}

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  return (
    <div className="app-shell">
      {children}
    </div>
  );
}

interface ScreenProps {
  children: ReactNode;
  className?: string;
}

export function Screen({ children, className }: ScreenProps) {
  return <section className={cx('screen', className)}>{children}</section>;
}

interface ScreenHeaderProps {
  title: string;
  description?: string;
  trailing?: ReactNode;
}

export function ScreenHeader({ title, description, trailing }: ScreenHeaderProps) {
  return (
    <header className="screen-header">
      <div>
        <h1 className="screen-header__title">{title}</h1>
        {description ? <p className="screen-header__description">{description}</p> : null}
      </div>
      {trailing ? <div className="screen-header__actions">{trailing}</div> : null}
    </header>
  );
}

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  elevated?: boolean;
}

export function Card({ children, className, elevated = false, ...props }: CardProps) {
  return (
    <div
      className={cx('card', elevated && 'card--elevated', className)}
      {...props}
    >
      {children}
    </div>
  );
}

interface SectionCardProps extends HTMLAttributes<HTMLDivElement> {
  title?: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
}

export function SectionCard({ title, subtitle, action, children, className, ...props }: SectionCardProps) {
  return (
    <Card className={cx('section-card', className)} {...props}>
      {(title || subtitle || action) ? (
        <div className="section-card__header">
          <div>
            {title ? <h2 className="section-card__title">{title}</h2> : null}
            {subtitle ? <p className="section-card__subtitle">{subtitle}</p> : null}
          </div>
          {action ? <div>{action}</div> : null}
        </div>
      ) : null}
      {children}
    </Card>
  );
}

// 접었다 펴는 상세 구역. 닫혀 있으면 내용은 그리지 않는다
// 펼친 상태는 기기에 기억한다
export function Fold({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  const key = `fold:${id}`;
  const [open, setOpen] = useState(() => localStorage.getItem(key) === '1');
  const toggle = () => {
    localStorage.setItem(key, open ? '0' : '1');
    setOpen(!open);
  };
  return (
    <div className="mb-3 rounded-xl border border-border bg-surface-secondary px-4">
      <button type="button" aria-expanded={open} onClick={toggle} className="flex min-h-[48px] w-full items-center justify-between text-left text-[14px] font-semibold text-text-primary">
        {title}
        <ChevronDown size={18} className={cx('text-text-tertiary', open && 'rotate-180')} />
      </button>
      {open ? <div className="pb-4">{children}</div> : null}
    </div>
  );
}

interface StackProps {
  children: ReactNode;
  className?: string;
}

export function Stack({ children, className }: StackProps) {
  return <div className={cx('stack', className)}>{children}</div>;
}

type ButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'danger' | 'ghost';
type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
}

export function Button({
  children,
  className,
  variant = 'secondary',
  size = 'md',
  fullWidth = false,
  ...props
}: ButtonProps) {
  return (
    <button
      className={cx(
        'button',
        `button--${variant}`,
        `button--${size}`,
        fullWidth && 'button--full',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
}

export function IconButton({ className, variant = 'ghost', ...props }: IconButtonProps) {
  return <Button variant={variant} size="icon" className={className} {...props} />;
}

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
}

export function Input({ label, hint, className, ...props }: InputProps) {
  return (
    <label className="field">
      {label ? <span className="field__label">{label}</span> : null}
      <input className={cx('input', className)} {...props} />
      {hint ? <span className="field__hint">{hint}</span> : null}
    </label>
  );
}

interface TextAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  hint?: string;
}

export function TextArea({ label, hint, className, ...props }: TextAreaProps) {
  return (
    <label className="field">
      {label ? <span className="field__label">{label}</span> : null}
      <textarea className={cx('textarea', className)} {...props} />
      {hint ? <span className="field__hint">{hint}</span> : null}
    </label>
  );
}

interface BadgeProps {
  children: ReactNode;
  tone?: 'default' | 'accent' | 'success' | 'warning' | 'danger';
  className?: string;
}

export function Badge({ children, tone = 'default', className }: BadgeProps) {
  return <span className={cx('badge', `badge--${tone}`, className)}>{children}</span>;
}

interface NoticeProps {
  children: ReactNode;
  tone?: 'default' | 'success' | 'warning' | 'danger';
  className?: string;
}

export function Notice({ children, tone = 'default', className }: NoticeProps) {
  return <div className={cx('notice', `notice--${tone}`, className)}>{children}</div>;
}

interface SegmentedControlProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options: Array<{ value: T; label: string }>;
  className?: string;
}

export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  className,
}: SegmentedControlProps<T>) {
  return (
    <div className={cx('segmented', className)} role="tablist">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="tab"
          aria-selected={value === option.value}
          className={cx('segmented__item', value === option.value && 'segmented__item--active')}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

interface ModalProps {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
}

export function Modal({
  open,
  title,
  description,
  onClose,
  children,
  footer,
  size = 'md',
}: ModalProps) {
  const titleId = useId();
  const sheetRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; });

  // 초점 이동·복귀, Esc 닫기, Tab 순환, 배경 스크롤 차단
  useEffect(() => {
    const sheet = sheetRef.current;
    if (!open || !sheet) return;
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    sheet.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      const sheets = document.querySelectorAll('.modal-sheet');
      if (sheets[sheets.length - 1] !== sheet) return; // 맨 위 모달만 반응
      if (e.key === 'Escape' && !e.isComposing) {
        onCloseRef.current();
        return;
      }
      if (e.key !== 'Tab') return;
      const items = [...sheet.querySelectorAll<HTMLElement>('button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])')]
        .filter((el) => !el.hasAttribute('disabled') && el.offsetParent !== null);
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || active === sheet)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div className="modal-backdrop" onClick={onClose}>
      <div ref={sheetRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={titleId} className={cx('modal-sheet', `modal-sheet--${size}`)} onClick={(e) => e.stopPropagation()}>
        <div className="modal-sheet__header">
          <div>
            <h2 id={titleId} className="modal-sheet__title">{title}</h2>
            {description ? <p className="modal-sheet__description">{description}</p> : null}
          </div>
          <button type="button" className="tap modal-sheet__close" onClick={onClose} aria-label="닫기">
            <X size={20} />
          </button>
        </div>
        <div className="modal-sheet__content">{children}</div>
        {footer ? <div className="modal-sheet__footer">{footer}</div> : null}
      </div>
    </div>,
    document.body
  );
}

interface MetricCardProps {
  label: string;
  value: string;
  icon?: ReactNode;
  tone?: 'default' | 'accent' | 'success' | 'warning';
}

export function MetricCard({ label, value, icon, tone = 'default' }: MetricCardProps) {
  return (
    <Card className={cx('metric-card', `metric-card--${tone}`)}>
      <div className="metric-card__icon">{icon}</div>
      <div>
        <div className="metric-card__value">{value}</div>
        <div className="metric-card__label">{label}</div>
      </div>
    </Card>
  );
}

interface ProgressBarProps {
  value: number;
  className?: string;
}

export function ProgressBar({ value, className }: ProgressBarProps) {
  return (
    <div className={cx('progress', className)}>
      <div className="progress__value" style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}
