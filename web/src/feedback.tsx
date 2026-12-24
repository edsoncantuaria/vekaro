import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { CircleAlert, CircleCheck, TriangleAlert } from "lucide-react";

export interface ToastAction {
  label: string;
  onSelect: () => void;
}
type Severity = "success" | "error" | "warn";
interface Notice {
  id: number;
  severity: Severity;
  message: string;
  action?: ToastAction;
}
export interface Toasts {
  success: (message: string, action?: ToastAction) => void;
  error: (message: string) => void;
  warn: (message: string) => void;
}

const ICONS = {
  success: CircleCheck,
  error: CircleAlert,
  warn: TriangleAlert,
};
const DURATION: Record<Severity, number> = {
  success: 4000,
  error: 7000,
  warn: 6000,
};

const ToastContext = createContext<Toasts>({
  success: () => undefined,
  error: () => undefined,
  warn: () => undefined,
});
export const useToast = () => useContext(ToastContext);

/** Um aviso por vez: o novo substitui o anterior e reinicia o tempo. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState<Notice | null>(null);
  const counter = useRef(0);
  const show = useCallback(
    (severity: Severity, message: string, action?: ToastAction) => {
      counter.current += 1;
      setNotice({ id: counter.current, severity, message, action });
    },
    [],
  );
  const toasts = useMemo<Toasts>(
    () => ({
      success: (message, action) => show("success", message, action),
      error: (message) => show("error", message),
      warn: (message) => show("warn", message),
    }),
    [show],
  );
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(
      () => setNotice(null),
      DURATION[notice.severity] + (notice.action ? 2000 : 0),
    );
    return () => window.clearTimeout(timer);
  }, [notice]);
  const Icon = notice ? ICONS[notice.severity] : null;
  return (
    <ToastContext.Provider value={toasts}>
      {children}
      <div
        className="toast-region"
        role="status"
        aria-live={notice?.severity === "error" ? "assertive" : "polite"}
      >
        {notice && Icon && (
          <div key={notice.id} className={`toast ${notice.severity}`}>
            <Icon size={16} aria-hidden="true" />
            <span>{notice.message}</span>
            {notice.action && (
              <button
                type="button"
                className="toast-action"
                onClick={() => {
                  notice.action?.onSelect();
                  setNotice(null);
                }}
              >
                {notice.action.label}
              </button>
            )}
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}
