import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import ToastViewport from "./ToastViewport";
import "./Toast.css";

const ToastContext = createContext(null);
const TOAST_DURATIONS = {
  success: 3000,
  info: 3000,
  error: 6000,
};
const MAX_TOASTS = 3;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const currentToasts = useRef([]);
  const nextId = useRef(0);
  const timers = useRef(new Map());

  const dismissToast = useCallback((id) => {
    const timer = timers.current.get(id);
    if (timer) {
      window.clearTimeout(timer);
      timers.current.delete(id);
    }
    const next = currentToasts.current.filter((toast) => toast.id !== id);
    currentToasts.current = next;
    setToasts(next);
  }, []);

  const showToast = useCallback((message, type = "info") => {
    if (typeof message !== "string" || !message.trim()) return;

    const safeType = Object.prototype.hasOwnProperty.call(TOAST_DURATIONS, type)
      ? type
      : "info";
    const id = nextId.current++;
    const toast = { id, message: message.trim(), type: safeType };
    const next = [...currentToasts.current, toast];
    const removed = next.slice(0, Math.max(0, next.length - MAX_TOASTS));
    removed.forEach(({ id: removedId }) => {
      const timer = timers.current.get(removedId);
      if (timer) window.clearTimeout(timer);
      timers.current.delete(removedId);
    });
    const visibleToasts = next.slice(-MAX_TOASTS);
    currentToasts.current = visibleToasts;
    setToasts(visibleToasts);

    timers.current.set(
      id,
      window.setTimeout(() => dismissToast(id), TOAST_DURATIONS[safeType]),
    );
  }, [dismissToast]);

  useEffect(() => () => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current.clear();
  }, []);

  return (
    <ToastContext.Provider value={{ showToast, dismissToast }}>
      {children}
      <ToastViewport toasts={toasts} onDismiss={dismissToast} />
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within a ToastProvider.");
  }
  return context;
}
