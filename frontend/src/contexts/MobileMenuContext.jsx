import { createContext, useCallback, useContext, useMemo, useState } from "react";

const MobileMenuContext = createContext(null);

export const useMobileMenu = () => {
  const ctx = useContext(MobileMenuContext);
  if (!ctx) throw new Error("useMobileMenu must be used within MobileMenuProvider");
  return ctx;
};

export const MobileMenuProvider = ({ children }) => {
  const [isOpen, setIsOpen] = useState(false);

  const openMenu = useCallback(() => setIsOpen(true), []);
  const closeMenu = useCallback(() => setIsOpen(false), []);

  const value = useMemo(() => ({ isOpen, openMenu, closeMenu }), [isOpen, openMenu, closeMenu]);

  return <MobileMenuContext.Provider value={value}>{children}</MobileMenuContext.Provider>;
};
