import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

export type ModalSize = 'sm' | 'md' | 'lg' | 'xl' | 'full';
export type ModalPlacement = 'center' | 'bottom' | 'responsive';

export interface ModalShellProps {
  /** Whether the modal is open and rendered. */
  isOpen: boolean;
  /** Called when the user requests to dismiss the modal (Escape, backdrop click, or header close button). */
  onClose: () => void;
  /** Modal contents. */
  children: React.ReactNode;
  /**
   * Optional built-in header title. When provided, `ModalShell` renders an accessible header bar
   * with a Space Mono title, optional `subtitle`/`headerIcon`/`headerActions`, and a >=44px close button,
   * automatically wiring `aria-labelledby`. Omit for headless/custom header layouts.
   */
  title?: React.ReactNode;
  /** Optional secondary line rendered below `title` in the built-in header. */
  subtitle?: React.ReactNode;
  /** Optional leading icon or badge rendered before `title` in the built-in header. */
  headerIcon?: React.ReactNode;
  /** Optional extra action buttons rendered next to the close button in the built-in header. */
  headerActions?: React.ReactNode;
  /** Optional sticky footer slot (automatically includes bottom safe-area inset padding). */
  footer?: React.ReactNode;
  /** Hide the built-in header close button (useful for mandatory onboarding dialogs). */
  hideCloseButton?: boolean;
  /** Accessible label for the built-in close button. Defaults to `"Close dialog"`. */
  closeButtonLabel?: string;
  /** Preset max-width / sizing. Defaults to `'md'`. */
  size?: ModalSize;
  /** Override max-width class directly if needed (e.g. `'max-w-3xl'`). */
  maxWidthClassName?: string;
  /**
   * Dialog placement:
   * - `'responsive'` (default): bottom sheet on mobile, centered dialog on `sm+`
   * - `'center'`: centered dialog on all viewports
   * - `'bottom'`: bottom sheet anchored to bottom on all viewports
   */
  placement?: ModalPlacement;
  /** Close when pressing Escape (only the topmost stacked modal responds). Defaults to `true`. */
  closeOnEscape?: boolean;
  /** Close when clicking directly on the backdrop. Defaults to `true`. */
  closeOnBackdrop?: boolean;
  /** Lock `document.body` scroll using ref-counted locking (safe for nested modals). Defaults to `true`. */
  lockScroll?: boolean;
  /** Apply bottom safe-area inset padding (`env(safe-area-inset-bottom)`). Defaults to `true`. */
  safeArea?: boolean;
  /** Z-index Tailwind class for modal stacking (e.g. `'z-[60]'` for a lightbox above a detail modal). Defaults to `'z-50'`. */
  zIndexClass?: string;
  /** Custom backdrop overlay classes. Defaults to `'bg-black/80 backdrop-blur-sm'`. */
  backdropClassName?: string;
  /** Extra classes merged onto the dialog surface panel. */
  panelClassName?: string;
  /** Extra classes merged onto the scrollable body wrapper (used when `title` or `footer` is set). */
  bodyClassName?: string;
  /**
   * When `true`, skips default card surface chrome (`bg-slate-900`, border, shadow, rounded corners)
   * while preserving portal rendering, scroll-lock, Escape stack, backdrop click, and ARIA attributes.
   * Ideal for full-screen photo lightboxes.
   */
  unstyled?: boolean;
  /** Accessible label for the dialog when `title` and `ariaLabelledBy` are omitted. */
  ariaLabel?: string;
  /** Explicit ID of an element labelling the dialog (headless mode). */
  ariaLabelledBy?: string;
  /** Optional ID of an element describing the dialog. */
  ariaDescribedBy?: string;
}

// ---------------------------------------------------------------------------
// Module-level coordination for nested modals (scroll lock + Escape stacking)
// ---------------------------------------------------------------------------

let activeScrollLockCount = 0;
let savedBodyOverflow = '';
let savedBodyPaddingRight = '';

function acquireBodyScrollLock(): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  if (activeScrollLockCount === 0) {
    savedBodyOverflow = document.body.style.overflow;
    savedBodyPaddingRight = document.body.style.paddingRight;

    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }
    document.body.style.overflow = 'hidden';
  }
  activeScrollLockCount += 1;
}

function releaseBodyScrollLock(): void {
  if (typeof document === 'undefined') return;

  activeScrollLockCount = Math.max(0, activeScrollLockCount - 1);
  if (activeScrollLockCount === 0) {
    document.body.style.overflow = savedBodyOverflow;
    document.body.style.paddingRight = savedBodyPaddingRight;
  }
}

const openModalStack: string[] = [];

function pushModalToStack(id: string): void {
  const existingIdx = openModalStack.indexOf(id);
  if (existingIdx !== -1) {
    openModalStack.splice(existingIdx, 1);
  }
  openModalStack.push(id);
}

function removeModalFromStack(id: string): void {
  const idx = openModalStack.indexOf(id);
  if (idx !== -1) {
    openModalStack.splice(idx, 1);
  }
}

function isTopmostModal(id: string): boolean {
  return openModalStack.length > 0 && openModalStack[openModalStack.length - 1] === id;
}

// ---------------------------------------------------------------------------
// Layout Class Maps
// ---------------------------------------------------------------------------

const SIZE_CLASSES: Record<ModalSize, string> = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-2xl',
  full: 'max-w-full h-full'
};

const CONTAINER_PLACEMENT_CLASSES: Record<ModalPlacement, string> = {
  center: 'items-center justify-center p-4',
  bottom: 'items-end justify-center sm:p-4',
  responsive: 'items-end sm:items-center justify-center sm:p-4'
};

const PANEL_RADIUS_CLASSES: Record<ModalPlacement, string> = {
  center: 'rounded-3xl border border-slate-800/90',
  bottom: 'rounded-t-3xl sm:rounded-3xl border-t sm:border border-slate-800/90',
  responsive: 'rounded-t-3xl sm:rounded-3xl border-t sm:border border-slate-800/90'
};

const PANEL_ANIMATION_CLASSES: Record<ModalPlacement, string> = {
  center: 'animate-in zoom-in-95 duration-200',
  bottom: 'animate-in slide-in-from-bottom-6 duration-200',
  responsive: 'animate-in slide-in-from-bottom-6 sm:zoom-in-95 duration-200'
};

export const ModalShell: React.FC<ModalShellProps> = ({
  isOpen,
  onClose,
  children,
  title,
  subtitle,
  headerIcon,
  headerActions,
  footer,
  hideCloseButton = false,
  closeButtonLabel = 'Close dialog',
  size = 'md',
  maxWidthClassName,
  placement = 'responsive',
  closeOnEscape = true,
  closeOnBackdrop = true,
  lockScroll = true,
  safeArea = true,
  zIndexClass = 'z-50',
  backdropClassName = 'bg-black/80 backdrop-blur-sm',
  panelClassName = '',
  bodyClassName = '',
  unstyled = false,
  ariaLabel,
  ariaLabelledBy,
  ariaDescribedBy
}) => {
  const modalId = useId();
  const titleId = `${modalId}-title`;
  const panelRef = useRef<HTMLDivElement>(null);
  const backdropPointerDownRef = useRef<boolean>(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const closeOnEscapeRef = useRef(closeOnEscape);
  closeOnEscapeRef.current = closeOnEscape;

  // Register on modal stack + handle Escape ONLY when this modal is topmost
  useEffect(() => {
    if (!isOpen) return;

    pushModalToStack(modalId);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (!closeOnEscapeRef.current) return;
      if (!isTopmostModal(modalId)) return;

      event.preventDefault();
      event.stopPropagation();
      onCloseRef.current();
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      removeModalFromStack(modalId);
    };
  }, [isOpen, modalId]);

  // Ref-counted body scroll lock
  useEffect(() => {
    if (!isOpen || !lockScroll) return;

    acquireBodyScrollLock();
    return () => {
      releaseBodyScrollLock();
    };
  }, [isOpen, lockScroll]);

  // Move focus into modal on open and restore previously focused element on close
  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return;

    const previouslyFocused = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;

    if (panel && !panel.contains(previouslyFocused)) {
      panel.focus({ preventScroll: true });
    }

    return () => {
      if (previouslyFocused && previouslyFocused.isConnected && typeof previouslyFocused.focus === 'function') {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, [isOpen]);

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  const hasBuiltInHeader = title !== undefined && title !== null;
  const effectiveLabelledBy = ariaLabelledBy || (hasBuiltInHeader ? titleId : undefined);
  const isFullSize = size === 'full';
  const widthClass = maxWidthClassName || SIZE_CLASSES[size];

  const handleBackdropPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    backdropPointerDownRef.current = e.target === e.currentTarget;
  };

  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!closeOnBackdrop) return;
    if (e.target === e.currentTarget && backdropPointerDownRef.current) {
      onClose();
    }
    backdropPointerDownRef.current = false;
  };

  const surfaceClasses = unstyled
    ? `relative w-full ${widthClass} outline-none ${panelClassName}`
    : [
        'relative w-full',
        widthClass,
        isFullSize ? 'max-h-full rounded-none border-0' : `max-h-[92dvh] ${PANEL_RADIUS_CLASSES[placement]}`,
        'bg-slate-900 text-slate-100 shadow-2xl sheet-elevated flex flex-col overflow-hidden outline-none',
        PANEL_ANIMATION_CLASSES[placement],
        !footer && safeArea ? 'pb-[env(safe-area-inset-bottom)]' : '',
        panelClassName
      ]
        .filter(Boolean)
        .join(' ');

  const modalNode = (
    <div
      className={`fixed inset-0 ${zIndexClass} flex ${
        isFullSize ? 'items-center justify-center p-0' : CONTAINER_PLACEMENT_CLASSES[placement]
      } ${backdropClassName} animate-in fade-in duration-150`}
      onPointerDown={handleBackdropPointerDown}
      onClick={handleBackdropClick}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={effectiveLabelledBy}
        aria-label={!effectiveLabelledBy ? ariaLabel : undefined}
        aria-describedby={ariaDescribedBy}
        tabIndex={-1}
        className={surfaceClasses}
      >
        {hasBuiltInHeader && (
          <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-slate-800/80 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              {headerIcon && <div className="shrink-0">{headerIcon}</div>}
              <div className="min-w-0">
                <h2
                  id={titleId}
                  className="font-mono text-base font-bold tracking-tight text-white truncate"
                >
                  {title}
                </h2>
                {subtitle && (
                  <p className="text-xs text-slate-400 truncate mt-0.5">{subtitle}</p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {headerActions}
              {!hideCloseButton && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label={closeButtonLabel}
                  className="min-w-[44px] min-h-[44px] -mr-1.5 rounded-full flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors active-press"
                >
                  <X className="w-5 h-5" />
                </button>
              )}
            </div>
          </div>
        )}

        {hasBuiltInHeader || footer ? (
          <div className={`flex-1 overflow-y-auto overscroll-contain ${bodyClassName}`}>
            {children}
          </div>
        ) : (
          children
        )}

        {footer && (
          <div
            className={`px-4 sm:px-5 pt-3 border-t border-slate-800/80 bg-slate-900/95 shrink-0 ${
              safeArea ? 'pb-[max(0.75rem,env(safe-area-inset-bottom))]' : 'pb-3'
            }`}
          >
            {footer}
          </div>
        )}
      </div>
    </div>
  );

  return createPortal(modalNode, document.body);
};
