import { money, type Charge, type Locale } from "./api";
import { t, type Key } from "./i18n";
import { useToast } from "./feedback";

const providerName = (provider: string, locale: Locale) =>
  provider === "manual"
    ? t(locale, "atShop")
    : provider === "stripe"
      ? "Stripe"
      : provider === "pix"
        ? "Pix"
        : "Mercado Pago";

export function CopyPix({ code, locale }: { code: string; locale: Locale }) {
  const toast = useToast();
  return (
    <button
      type="button"
      className="btn small"
      onClick={() =>
        void navigator.clipboard
          .writeText(code)
          .then(() => toast.success(t(locale, "pixCopied")))
          .catch(() => toast.error(t(locale, "copyFailed")))
      }
    >
      {t(locale, "copyPix")}
    </button>
  );
}

export function OrderCharges({
  charges,
  locale,
  onReceipt,
  onConfirmPix,
}: {
  charges: Charge[];
  locale: Locale;
  onReceipt: (chargeId: string) => void;
  onConfirmPix: (charge: Charge) => void;
}) {
  if (charges.length === 0) return null;
  return (
    <div>
      <h3>{t(locale, "charges")}</h3>
      {charges.map((charge) => {
        const paid = charge.status === "paid";
        return (
          <div className="item-row charge-row" key={charge.id}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="strong">{money(charge.amountCents, locale)}</div>
              <div className="cell-sub">
                {providerName(charge.provider, locale)}
                {charge.method
                  ? ` · ${t(locale, charge.method as Key)}`
                  : ""} · {charge.installments}x ·{" "}
                {paid ? t(locale, "paidStatus") : t(locale, "pending")}
              </div>
              {charge.pixCode && !paid && (
                <div className="cell-sub pix-code">
                  {t(locale, "pixCode")}: {charge.pixCode}
                </div>
              )}
            </div>
            {!paid && charge.checkoutUrl && (
              <a
                className="btn small"
                href={charge.checkoutUrl}
                target="_blank"
                rel="noreferrer"
              >
                {t(locale, "openCheckout")}
              </a>
            )}
            {!paid && charge.pixCode && (
              <>
                <CopyPix code={charge.pixCode} locale={locale} />
                <button
                  type="button"
                  className="btn small"
                  onClick={() => onConfirmPix(charge)}
                >
                  {t(locale, "confirmPix")}
                </button>
              </>
            )}
            {paid && (
              <button
                type="button"
                className="btn small"
                onClick={() => onReceipt(charge.id)}
              >
                {t(locale, "receipt")}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
