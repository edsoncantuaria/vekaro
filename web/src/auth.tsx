import { useState } from "react";
import { errorText, post, type Locale } from "./api";
import { t } from "./i18n";
import { Field, Modal } from "./components";

export function AuthModal({
  mode,
  locale,
  resetToken,
  onClose,
  onMode,
  onDone,
}: {
  mode: "login" | "register" | "forgot" | "reset";
  locale: Locale;
  resetToken: string;
  onClose: () => void;
  onMode: (m: "login" | "register" | "forgot" | "reset") => void;
  onDone: () => void;
}) {
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    companyName: "",
  });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: string) => setForm({ ...form, [k]: v });
  const title =
    mode === "register"
      ? t(locale, "registerTitle")
      : mode === "forgot"
        ? t(locale, "forgotTitle")
        : mode === "reset"
          ? t(locale, "newPassword")
          : t(locale, "loginTitle");
  async function submit() {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (mode === "register")
        await post("/api/auth/register", { ...form, locale });
      else if (mode === "login")
        await post("/api/auth/login", {
          email: form.email,
          password: form.password,
        });
      else if (mode === "forgot") {
        await post("/api/auth/forgot", { email: form.email });
        setNotice(t(locale, "resetSent"));
        return;
      } else {
        await post("/api/auth/reset", {
          token: resetToken,
          password: form.password,
        });
        onMode("login");
        return;
      }
      onDone();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title={title} onClose={onClose}>
      {error && (
        <div className="error-box" role="alert">
          {error}
        </div>
      )}
      {notice && <div className="notice-box">{notice}</div>}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
        style={{ display: "grid", gap: 12 }}
      >
        {mode === "register" && (
          <>
            <Field label={t(locale, "yourName")}>
              <input
                value={form.name}
                onChange={(e) => set("name", e.target.value)}
                autoComplete="name"
              />
            </Field>
            <Field label={t(locale, "shopName")}>
              <input
                value={form.companyName}
                onChange={(e) => set("companyName", e.target.value)}
                autoComplete="organization"
              />
            </Field>
          </>
        )}
        {mode !== "reset" && (
          <Field label={t(locale, "email")}>
            <input
              type="email"
              value={form.email}
              onChange={(e) => set("email", e.target.value)}
              autoComplete="email"
            />
          </Field>
        )}
        {mode !== "forgot" && (
          <Field
            label={
              mode === "reset"
                ? t(locale, "newPassword")
                : t(locale, "password")
            }
          >
            <input
              type="password"
              value={form.password}
              onChange={(e) => set("password", e.target.value)}
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
            />
          </Field>
        )}
        {(mode === "register" || mode === "reset") && (
          <p className="field-hint">{t(locale, "passwordHint")}</p>
        )}
        <button
          type="submit"
          className="btn primary"
          disabled={busy}
          aria-busy={busy}
        >
          {mode === "register"
            ? t(locale, "start")
            : mode === "forgot"
              ? t(locale, "sendReset")
              : mode === "reset"
                ? t(locale, "resetPassword")
                : t(locale, "enter")}
        </button>
      </form>
      <div className="actions-row" style={{ marginTop: 14 }}>
        {mode === "login" && (
          <>
            <button
              type="button"
              className="btn ghost"
              onClick={() => onMode("forgot")}
            >
              {t(locale, "forgot")}
            </button>
            <button
              type="button"
              className="btn ghost"
              onClick={() => onMode("register")}
            >
              {t(locale, "noAccount")}
            </button>
          </>
        )}
        {mode !== "login" && (
          <button
            type="button"
            className="btn ghost"
            onClick={() => onMode("login")}
          >
            {t(locale, "haveAccount")}
          </button>
        )}
      </div>
    </Modal>
  );
}
