import { useEffect, useRef, useState, type CSSProperties } from "react";
import { api, money, plateFmt, type Locale } from "./api";
import { t, type Key } from "./i18n";
import { Logo, StatusChip } from "./components";
import {
  DecryptedText,
  MagneticButton,
  TicketJourney,
  spotlight,
} from "./landing-motion";
import type { Plans } from "./panels-manage";

interface SampleVehicle {
  n: number;
  plate: string;
  vehicle: string;
  customer: string;
  status: string;
  total: number;
  balance: number;
  defaultBox: number;
}

const SAMPLE_VEHICLES: SampleVehicle[] = [
  {
    n: 128,
    plate: "BRA2E19",
    vehicle: "Fiat Toro Volcano",
    customer: "Marina Duarte",
    status: "in_progress",
    total: 184000,
    balance: 92000,
    defaultBox: 2,
  },
  {
    n: 127,
    plate: "FJK4A08",
    vehicle: "VW Polo Highline",
    customer: "Roberto Sales",
    status: "awaiting_approval",
    total: 96500,
    balance: 96500,
    defaultBox: 1,
  },
  {
    n: 126,
    plate: "QWE7H42",
    vehicle: "Toyota Corolla Altis",
    customer: "Ana Beatriz Lima",
    status: "ready",
    total: 132000,
    balance: 0,
    defaultBox: 3,
  },
];

const BOXES = [
  {
    index: 0,
    num: "01",
    titleKey: "box1Title" as Key,
    shortKey: "box1Short" as Key,
    detailKey: "box1Detail" as Key,
  },
  {
    index: 1,
    num: "02",
    titleKey: "box2Title" as Key,
    shortKey: "box2Short" as Key,
    detailKey: "box2Detail" as Key,
  },
  {
    index: 2,
    num: "03",
    titleKey: "box3Title" as Key,
    shortKey: "box3Short" as Key,
    detailKey: "box3Detail" as Key,
  },
  {
    index: 3,
    num: "04",
    titleKey: "box4Title" as Key,
    shortKey: "box4Short" as Key,
    detailKey: "box4Detail" as Key,
  },
];

export function Landing({
  locale,
  localeSelect,
  onStart,
  onEnter,
}: {
  locale: Locale;
  localeSelect: React.ReactNode;
  onStart: () => void;
  onEnter: () => void;
}) {
  const [plans, setPlans] = useState<Plans>({});
  const [vehicleIdx, setVehicleIdx] = useState(0);
  const [activeBox, setActiveBox] = useState(SAMPLE_VEHICLES[0].defaultBox);
  const [tipOpen, setTipOpen] = useState(false);
  const tipRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void api<{ plans: Plans }>("/api/plans")
      .then((d) => setPlans(d.plans))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!tipOpen) return;
    const onDown = (e: MouseEvent) => {
      if (tipRef.current && !tipRef.current.contains(e.target as Node))
        setTipOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setTipOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [tipOpen]);

  const currentCar = SAMPLE_VEHICLES[vehicleIdx];
  const currentBay = BOXES[activeBox];
  const planEntries = Object.entries(plans);

  function selectVehicle(idx: number) {
    setVehicleIdx(idx);
    setActiveBox(SAMPLE_VEHICLES[idx].defaultBox);
  }

  function stepBox(delta: number) {
    setActiveBox((prev) => (prev + delta + BOXES.length) % BOXES.length);
  }

  return (
    <div className="yard-landing">
      <header className="yard-top">
        <span className="yard-brand">
          <span className="yard-seal" aria-hidden="true">
            <Logo size={18} />
          </span>
          <span className="yard-wordmark">Vekaro</span>
        </span>
        <span className="spacer" />
        <div className="yard-top-actions">
          {localeSelect}
          <button type="button" className="yard-enter" onClick={onEnter}>
            {t(locale, "enter")}
          </button>
        </div>
      </header>

      <main className="yard-main">
        <section className="yard-hero">
          <div className="yard-hero-copy">
            <h1>{t(locale, "heroTitle")}</h1>
            <div className="yard-lead-row">
              <p className="yard-lead">{t(locale, "heroBody")}</p>
              <div className="yard-tip-wrap" ref={tipRef}>
                <button
                  type="button"
                  className="yard-tip-btn"
                  aria-label={t(locale, "heroTipLabel")}
                  aria-expanded={tipOpen}
                  onClick={() => setTipOpen((v) => !v)}
                >
                  i
                </button>
                {tipOpen && (
                  <div className="yard-tip-popover" role="note">
                    {t(locale, "heroTipBody")}
                  </div>
                )}
              </div>
            </div>
          </div>
          <div className="yard-hero-cta">
            <MagneticButton className="yard-cta" onClick={onStart}>
              <span>{t(locale, "start")}</span>
              <span className="yard-cta-arrow" aria-hidden="true">
                →
              </span>
            </MagneticButton>
          </div>
        </section>

        <TicketJourney
          locale={locale}
          orderNumber={SAMPLE_VEHICLES[0].n}
          plate={SAMPLE_VEHICLES[0].plate}
        />

        <section
          className="yard-floor"
          aria-label={t(locale, "yardHeading")}
          style={{ "--box-index": activeBox } as CSSProperties}
        >
          <div className="yard-floor-bar">
            <div className="yard-floor-meta">
              <h2 className="yard-floor-title">{t(locale, "yardHeading")}</h2>
              <span className="yard-demo-badge">
                {t(locale, "yardDemoBadge")}
              </span>
            </div>
            <div className="yard-controls">
              <div
                className="yard-plates-switch"
                role="group"
                aria-label={t(locale, "yardVehiclesLabel")}
              >
                {SAMPLE_VEHICLES.map((car, idx) => (
                  <button
                    type="button"
                    key={car.plate}
                    className={
                      idx === vehicleIdx
                        ? "yard-plate-pill active"
                        : "yard-plate-pill"
                    }
                    aria-pressed={idx === vehicleIdx}
                    onClick={() => selectVehicle(idx)}
                  >
                    {plateFmt(car.plate)}
                  </button>
                ))}
              </div>
              <div className="yard-step-btns">
                <button
                  type="button"
                  className="yard-step-btn"
                  aria-label={t(locale, "yardPrev")}
                  onClick={() => stepBox(-1)}
                >
                  ←
                </button>
                <button
                  type="button"
                  className="yard-step-btn"
                  aria-label={t(locale, "yardNext")}
                  onClick={() => stepBox(1)}
                >
                  →
                </button>
              </div>
            </div>
          </div>

          <div className="yard-lane" aria-live="polite">
            <div className="yard-lane-track" aria-hidden="true" />
            <div className="plate-carrier">
              <div className="license-plate">
                <div className="plate-band">
                  <span>VEKARO</span>
                  <span>
                    {t(locale, "boxWord")} {currentBay.num} · #{currentCar.n}
                  </span>
                </div>
                <DecryptedText
                  className="plate-code"
                  text={plateFmt(currentCar.plate)}
                />
              </div>
            </div>
          </div>

          <div
            className="yard-bays"
            role="tablist"
            aria-label={t(locale, "yardHeading")}
          >
            {BOXES.map((bay) => {
              const isActive = bay.index === activeBox;
              return (
                <button
                  type="button"
                  role="tab"
                  key={bay.num}
                  id={`yard-tab-${bay.num}`}
                  aria-selected={isActive}
                  aria-controls="yard-readout-panel"
                  className={isActive ? "yard-bay active" : "yard-bay"}
                  onClick={() => setActiveBox(bay.index)}
                  onPointerMove={spotlight}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
                      e.preventDefault();
                      stepBox(1);
                    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
                      e.preventDefault();
                      stepBox(-1);
                    }
                  }}
                >
                  <span className="bay-corner tl" aria-hidden="true" />
                  <span className="bay-corner tr" aria-hidden="true" />
                  <span className="bay-corner bl" aria-hidden="true" />
                  <span className="bay-corner br" aria-hidden="true" />
                  <span className="bay-head">
                    <span className="bay-num">
                      {t(locale, "boxWord")} {bay.num}
                    </span>
                    <span className="bay-dot" aria-hidden="true" />
                  </span>
                  <span className="bay-stencil" aria-hidden="true">
                    {bay.num}
                  </span>
                  <span className="bay-title">{t(locale, bay.titleKey)}</span>
                  <span className="bay-short">{t(locale, bay.shortKey)}</span>
                </button>
              );
            })}
          </div>

          <div
            className="yard-readout"
            id="yard-readout-panel"
            role="tabpanel"
            aria-labelledby={`yard-tab-${currentBay.num}`}
          >
            <div className="yard-readout-left">
              <div className="yard-readout-kicker">
                {t(locale, "boxWord")} {currentBay.num} ·{" "}
                {t(locale, currentBay.titleKey)}
              </div>
              <p className="yard-readout-detail">
                {t(locale, currentBay.detailKey)}
              </p>
            </div>
            <div className="yard-readout-car">
              <div className="yard-readout-line">
                <span className="yard-readout-strong">
                  #{currentCar.n} · {currentCar.vehicle}
                </span>
                <StatusChip status={currentCar.status} locale={locale} />
              </div>
              <div className="yard-readout-metrics">
                <span>
                  {t(locale, "customer")}:{" "}
                  <strong>{currentCar.customer}</strong>
                </span>
                <span>
                  {t(locale, "total")}:{" "}
                  <strong>{money(currentCar.total, locale)}</strong>
                </span>
                <span>
                  {t(locale, "balance")}:{" "}
                  <strong>{money(currentCar.balance, locale)}</strong>
                </span>
              </div>
            </div>
          </div>
        </section>

        {planEntries.length > 0 && (
          <section className="yard-plans" aria-label={t(locale, "plans")}>
            <div className="yard-plans-head">
              <h2>{t(locale, "plans")}</h2>
              <p>{t(locale, "plansLead")}</p>
            </div>
            <div className="yard-plans-row">
              {planEntries.map(([key, plan]) => (
                <div
                  className="yard-plan-bay"
                  key={key}
                  onPointerMove={spotlight}
                >
                  <div className="yard-plan-name">{plan.name}</div>
                  <div className="yard-plan-price">
                    {money(plan.priceCents, locale)}
                    <span>{t(locale, "perMonth")}</span>
                  </div>
                  <ul className="yard-plan-list">
                    <li>
                      {plan.ordersPerMonth >= 100000
                        ? `${t(locale, "ordersMonth")}: ${t(locale, "unlimited")}`
                        : `${plan.ordersPerMonth} ${t(locale, "ordersMonth")}`}
                    </li>
                    <li>
                      {plan.bays} {t(locale, "baysWord")}
                    </li>
                    <li>
                      {plan.mechanics} {t(locale, "mechanicsWord")}
                    </li>
                  </ul>
                  <button
                    type="button"
                    className="yard-plan-btn"
                    onClick={onStart}
                  >
                    {t(locale, "start")}
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      <footer className="yard-foot">
        <span className="yard-brand">
          <span className="yard-seal" aria-hidden="true">
            <Logo size={16} />
          </span>
          <span className="yard-wordmark">Vekaro</span>
        </span>
        <span className="yard-foot-tag">{t(locale, "tagline")}</span>
      </footer>
    </div>
  );
}
