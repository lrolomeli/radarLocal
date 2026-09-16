import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

const HeaderAction = ({ children }) => {
  const [target, setTarget] = useState(null);

  useEffect(() => {
    setTarget(document.getElementById("app-header-slot"));
  }, []);

  if (!target || !children) return null;
  return createPortal(children, target);
};

export default HeaderAction;
