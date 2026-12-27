import { useEffect, useRef, useState } from "react";

/** Opens and closes an edit window, and gives its button the focus back afterwards. */
export function useEditWindow() {
  const [isOpen, setIsOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const returnsFocus = useRef(false);

  // The window loads late and then replaces the page's focus, so it can't tell which button opened it.
  useEffect(() => {
    if (isOpen || !returnsFocus.current) return;
    returnsFocus.current = false;
    buttonRef.current?.focus();
  }, [isOpen]);

  function close() {
    returnsFocus.current = true;
    setIsOpen(false);
  }

  return { isOpen, open: () => setIsOpen(true), close, buttonRef };
}
