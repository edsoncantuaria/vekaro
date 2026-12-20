import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { t, type Key } from "./i18n";
import type { Locale } from "./api";
import { plateFmt } from "./api";
import { StatusChip } from "./components";

const query = "(prefers-reduced-motion: reduce)";
const prefersReduced = () =>
  typeof window !== "undefined" && window.matchMedia(query).matches;

const GLYPHS = "ABCDEFGHJKLMNPQRSTUVWXYZ0123456789";

/** Texto que "decodifica" da esquerda para a direita quando entra na tela ou muda. */
export function DecryptedText({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [seen, setSeen] = useState(false);
  const [shown, setShown] = useState(text);

  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        setSeen(true);
        io.disconnect();
      }
    });
    io.observe(el);
    return () => io.disconnect();
  }, [seen]);

  useEffect(() => {
    if (!seen || prefersReduced()) {
      setShown(text);
      return;
    }
    let frame = 0;
    const total = text.length * 3;
    const id = window.setInterval(() => {
      frame += 1;
      const revealed = Math.floor(frame / 3);
      setShown(
        text
          .split("")
          .map((ch, i) =>
            i < revealed || ch === "-"
              ? ch
              : GLYPHS[Math.floor(Math.random() * GLYPHS.length)],
          )
          .join(""),
      );
      if (frame >= total) {
        window.clearInterval(id);
        setShown(text);
      }
    }, 38);
    return () => window.clearInterval(id);
  }, [text, seen]);

  return (
    <span ref={ref} className={className}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">{shown}</span>
    </span>
  );
}

/** Holofote que segue o ponteiro: grava --mx/--my no elemento. */
export function spotlight(e: ReactPointerEvent<HTMLElement>) {
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
  e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
}

/** Botão que se inclina levemente na direção do ponteiro. */
export function MagneticButton({
  className,
  onClick,
  children,
}: {
  className: string;
  onClick: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  function move(e: ReactPointerEvent<HTMLButtonElement>) {
    const el = ref.current;
    if (!el || e.pointerType === "touch" || prefersReduced()) return;
    const r = el.getBoundingClientRect();
    const dx = (e.clientX - (r.left + r.width / 2)) * 0.18;
    const dy = (e.clientY - (r.top + r.height / 2)) * 0.28;
    el.style.transform = `translate3d(${Math.max(-8, Math.min(8, dx))}px, ${Math.max(-5, Math.min(5, dy))}px, 0)`;
  }
  function reset() {
    if (ref.current) ref.current.style.transform = "";
  }
  return (
    <button
      ref={ref}
      type="button"
      className={className}
      onClick={onClick}
      onPointerMove={move}
      onPointerLeave={reset}
      onBlur={reset}
    >
      {children}
    </button>
  );
}

const STATIONS: { title: Key; body: Key; status: string }[] = [
  { title: "stn1Title", body: "stn1Body", status: "quote" },
  { title: "stn2Title", body: "stn2Body", status: "awaiting_approval" },
  { title: "stn3Title", body: "stn3Body", status: "approved" },
  { title: "stn4Title", body: "stn4Body", status: "delivered" },
];

/** Ticket da ordem que avança pelas estações conforme a rolagem da seção. */
export function TicketJourney({
  locale,
  orderNumber,
  plate,
}: {
  locale: Locale;
  orderNumber: number;
  plate: string;
}) {
  const sectionRef = useRef<HTMLElement>(null);
  const [stage, setStage] = useState(0);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section || prefersReduced()) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = section.getBoundingClientRect();
      const span = Math.max(1, r.height - window.innerHeight);
      const p = Math.min(1, Math.max(0, -r.top / span));
      section.style.setProperty("--p", p.toFixed(4));
      setStage(Math.round(p * (STATIONS.length - 1)));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      className="yard-journey"
      aria-label={t(locale, "ticketHeading")}
      style={{ "--p": 0 } as CSSProperties}
    >
      <div className="yard-journey-stick">
        <div className="yard-journey-head">
          <h2>{t(locale, "ticketHeading")}</h2>
          <p>{t(locale, "ticketLead")}</p>
        </div>
        <div className="yard-rail">
          <div className="yard-rail-line" aria-hidden="true" />
          <div className="yard-ticket-mover" aria-hidden="true">
            <div className="yard-ticket">
              <span className="yard-ticket-order">
                {t(locale, "ticketOrder")} #{orderNumber}
              </span>
              <span className="yard-ticket-plate">{plateFmt(plate)}</span>
              <StatusChip status={STATIONS[stage].status} locale={locale} />
            </div>
          </div>
          <ol className="yard-stations">
            {STATIONS.map((st, i) => (
              <li
                key={st.title}
                className={
                  i === stage
                    ? "yard-station current"
                    : i < stage
                      ? "yard-station done"
                      : "yard-station"
                }
                aria-current={i === stage ? "step" : undefined}
              >
                <span className="yard-station-idx">0{i + 1}</span>
                <h3>{t(locale, st.title)}</h3>
                <p>{t(locale, st.body)}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
