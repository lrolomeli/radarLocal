import { createContext, useCallback, useContext, useMemo, useState } from "react";

const HeaderTitleContext = createContext(null);

export const useHeaderTitle = () => {
  const ctx = useContext(HeaderTitleContext);
  if (!ctx) throw new Error("useHeaderTitle must be used within HeaderTitleProvider");
  return ctx;
};

export const HeaderTitleProvider = ({ children }) => {
  const [title, setTitleState] = useState(null);
  const setTitle = useCallback((value) => setTitleState(value || null), []);
  const value = useMemo(() => ({ title, setTitle }), [title, setTitle]);

  return <HeaderTitleContext.Provider value={value}>{children}</HeaderTitleContext.Provider>;
};
