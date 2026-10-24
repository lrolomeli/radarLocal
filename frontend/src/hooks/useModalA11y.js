import { useEffect, useRef } from "react";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const modalStack = [];
let scrollLockCount = 0;
let previousOverflow = "";

const lockScroll = () => {
  if (scrollLockCount === 0) {
    previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
  }
  scrollLockCount += 1;
};

const unlockScroll = () => {
  scrollLockCount = Math.max(0, scrollLockCount - 1);
  if (scrollLockCount === 0) document.body.style.overflow = previousOverflow;
};

const getFocusable = (panel) =>
  panel ? Array.from(panel.querySelectorAll(FOCUSABLE)).filter((el) => el.offsetParent !== null) : [];

export const useModalA11y = ({ open, onClose, initialFocusRef, closeOnEscape = true }) => {
  const panelRef = useRef(null);
  const onCloseRef = useRef(onClose);
  const idRef = useRef(Symbol("modal"));

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return undefined;

    const id = idRef.current;
    const previouslyFocused = document.activeElement;
    modalStack.push(id);
    lockScroll();

    const panel = panelRef.current;
    const initial = initialFocusRef?.current || getFocusable(panel)[0] || panel;
    const focusTimer = window.setTimeout(() => initial?.focus?.(), 0);

    const onKeyDown = (event) => {
      if (modalStack[modalStack.length - 1] !== id) return;

      if (event.key === "Escape" && closeOnEscape) {
        event.stopPropagation();
        onCloseRef.current?.();
        return;
      }
      if (event.key !== "Tab" || !panel) return;

      const focusable = getFocusable(panel);
      if (focusable.length === 0) {
        event.preventDefault();
        panel.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (event.shiftKey && (active === first || active === panel)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener("keydown", onKeyDown);
      const index = modalStack.lastIndexOf(id);
      if (index !== -1) modalStack.splice(index, 1);
      unlockScroll();
      previouslyFocused?.focus?.();
    };
  }, [open, initialFocusRef, closeOnEscape]);

  return panelRef;
};
