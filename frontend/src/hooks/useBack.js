import { useCallback } from "react";
import { useNavigate } from "react-router-dom";

const hasHistory = () => (window.history.state?.idx ?? 0) > 0;

export function useBack() {
  const navigate = useNavigate();

  return useCallback(() => {
    if (hasHistory()) {
      navigate(-1);
      return;
    }
    navigate("/", { replace: true });
  }, [navigate]);
}
