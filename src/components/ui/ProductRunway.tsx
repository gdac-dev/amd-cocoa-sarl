"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion, type PanInfo } from "framer-motion";
import { ArrowLeft, ArrowRight, Check, Plus } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { useTranslation } from "@/context/TranslationContext";

export type RunwayProduct = {
  id: string;
  name: string;
  price: number;
  shortDescription: string;
  image: string | null;
  stock: number;
  unit: string;
  category: { name: string } | null;
};

// One soft background tone per product — the section fades between them.
const PALETTE = ["#efe4d6", "#ead2bf", "#f2e6c4", "#e3dad0", "#e9dcc9", "#dfe3d6"];
const FALLBACK_IMAGE = "/media__1775744053671.png";
const SERIF = "var(--font-instrument-serif), Georgia, serif";
const EASE = [0.22, 1, 0.36, 1] as const;

const formatPrice = (n: number) =>
  `${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ")} FCFA`;
const pad = (n: number) => n.toString().padStart(2, "0");

/** Position of a product on the runway relative to the active one. */
function stagePose(offset: number, reduced: boolean) {
  const blur = (px: number) => (reduced ? "blur(0px)" : `blur(${px}px)`);
  if (offset === 0) return { x: "0%", scale: 1, opacity: 1, filter: blur(0), zIndex: 50 };
  if (offset === -1) return { x: "-105%", scale: 1.12, opacity: 0.35, filter: blur(10), zIndex: 45 };
  if (offset < -1) return { x: "-170%", scale: 1.2, opacity: 0, filter: blur(14), zIndex: 0 };
  return {
    x: `${62 + (offset - 1) * 42}%`,
    scale: Math.pow(0.78, offset),
    opacity: offset > 3 ? 0 : 1 - offset * 0.12,
    filter: blur(1.5 + offset * 2),
    zIndex: 50 - offset,
  };
}

export function ProductRunway({ products }: { products: RunwayProduct[] }) {
  const { addToCart } = useCart();
  const { t } = useTranslation();
  const reduced = !!useReducedMotion();

  const [active, setActive] = useState(0);
  const [qty, setQty] = useState<Record<string, number>>({});
  const [addedId, setAddedId] = useState<string | null>(null);
  const [failed, setFailed] = useState<Record<string, boolean>>({});
  const [hotspot, setHotspot] = useState<number | null>(null);
  const dragging = useRef(false);

  const count = products.length;
  const select = useCallback((i: number) => {
    setActive(i);
    setHotspot(null);
  }, []);
  const go = useCallback(
    (dir: number) => select(Math.min(count - 1, Math.max(0, active + dir))),
    [active, count, select]
  );

  // Mouse-wheel / trackpad navigation: while the section fills the viewport,
  // scrolling walks the runway; at the first/last product the page scrolls normally.
  const sectionRef = useRef<HTMLElement>(null);
  const navState = useRef({ active: 0, count });
  const wheel = useRef({ acc: 0, lockedUntil: 0 });
  useEffect(() => {
    navState.current = { active, count };
  }, [active, count]);
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (delta === 0) return;
      const dir = delta > 0 ? 1 : -1;
      const { active: cur, count: total } = navState.current;
      const canMove = dir > 0 ? cur < total - 1 : cur > 0;
      if (!canMove) {
        wheel.current.acc = 0;
        return;
      }
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      if (r.top > vh * 0.3 || r.bottom < vh * 0.7) return; // not centred yet: let the page scroll
      e.preventDefault();
      const now = performance.now();
      if (now < wheel.current.lockedUntil) return;
      wheel.current.acc += delta;
      if (Math.abs(wheel.current.acc) < 30) return;
      wheel.current.acc = 0;
      wheel.current.lockedUntil = now + 750;
      setActive(cur + dir);
      setHotspot(null);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  useEffect(() => {
    if (!addedId) return;
    const id = setTimeout(() => setAddedId(null), 1600);
    return () => clearTimeout(id);
  }, [addedId]);

  if (count === 0) return null;

  const current = products[active];
  const imgSrc = (p: RunwayProduct) => (failed[p.id] || !p.image ? FALLBACK_IMAGE : p.image);
  const qtyOf = (id: string) => qty[id] ?? 1;

  const add = (p: RunwayProduct) => {
    addToCart({ id: p.id, name: p.name, price: p.price, quantity: qtyOf(p.id), image: imgSrc(p) });
    setAddedId(p.id);
  };

  // Active product + the next two, shown as stacked cards on the right.
  const sideCards = [0, 1, 2]
    .map((k) => products[(active + k) % count])
    .filter((p, i, arr) => arr.findIndex((x) => x.id === p.id) === i);

  const hotspots = [
    { top: "26%", left: "30%", label: current.category?.name ?? "AMD Cocoa" },
    { top: "56%", left: "66%", label: `${formatPrice(current.price)} · ${current.unit}` },
    { top: "84%", left: "44%", label: `${current.stock} ${t("home.runway.in_stock")}` },
  ];

  const onDragEnd = (_: unknown, info: PanInfo) => {
    const swipe = info.offset.x + info.velocity.x * 0.2;
    if (swipe < -60) go(1);
    else if (swipe > 60) go(-1);
    setTimeout(() => (dragging.current = false), 50);
  };

  return (
    <motion.section
      ref={sectionRef}
      aria-roledescription="carousel"
      aria-label={t("home.runway.eyebrow")}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") go(1);
        if (e.key === "ArrowLeft") go(-1);
      }}
      className="relative overflow-hidden outline-none select-none text-(--color-cocoa-900)"
      animate={{ backgroundColor: PALETTE[active % PALETTE.length] }}
      transition={{ duration: 0.9, ease: EASE }}
    >
      {/* Soft floor light */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-white/50 to-transparent" />

      <div className="relative mx-auto max-w-[1440px] px-6 lg:px-12 pt-12 pb-10 lg:h-[86vh] lg:min-h-[680px] lg:max-h-[900px]">
        {/* Giant number */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
          <AnimatePresence mode="popLayout">
            <motion.span
              key={active}
              initial={{ opacity: 0, y: 60 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -60 }}
              transition={{ duration: 0.8, ease: EASE }}
              className="italic leading-none text-white/60"
              style={{ fontFamily: SERIF, fontSize: "clamp(14rem, 34vw, 32rem)" }}
            >
              {pad(active + 1)}
            </motion.span>
          </AnimatePresence>
        </div>

        {/* Heading */}
        <div className="relative z-20 max-w-sm">
          <p className="text-[11px] uppercase tracking-[0.25em] text-(--color-cocoa-600)">{t("home.runway.eyebrow")}</p>
          <h2 className="mt-3 text-4xl lg:text-5xl leading-[1.05] text-(--color-cocoa-900)" style={{ fontFamily: SERIF }}>
            {t("home.runway.title_1")}
            <br />
            {t("home.runway.title_2")}
          </h2>
        </div>

        {/* Stage */}
        <motion.div
          drag="x"
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.15}
          dragMomentum={false}
          onDragStart={() => (dragging.current = true)}
          onDragEnd={onDragEnd}
          className="relative z-10 mt-4 h-[420px] sm:h-[480px] lg:absolute lg:inset-x-0 lg:top-[6%] lg:bottom-[13%] lg:mt-0 lg:h-auto cursor-grab active:cursor-grabbing touch-pan-y"
        >
          {products.map((p, i) => {
            const offset = i - active;
            const isActive = offset === 0;
            return (
              <div key={p.id} className="pointer-events-none absolute inset-0 flex items-end justify-center pb-6">
                <motion.div
                  initial={false}
                  animate={stagePose(offset, reduced)}
                  transition={{ duration: 0.9, ease: EASE }}
                  style={{ originY: 1 }}
                  className={`relative w-[54vw] max-w-[300px] sm:w-[36vw] lg:w-[22vw] lg:max-w-[340px] aspect-[3/4] ${
                    Math.abs(offset) <= 3 ? "pointer-events-auto" : ""
                  }`}
                  onClick={() => {
                    if (!dragging.current && !isActive) select(i);
                  }}
                >
                  <div className="absolute inset-0 overflow-hidden rounded-[28px] bg-(--color-cocoa-100) shadow-[0_30px_60px_-20px_rgba(59,32,18,0.45)]">
                    <Image
                      src={imgSrc(p)}
                      alt={p.name}
                      fill
                      draggable={false}
                      sizes="(max-width: 640px) 54vw, (max-width: 1024px) 36vw, 340px"
                      className="object-cover"
                      onError={() => setFailed((f) => ({ ...f, [p.id]: true }))}
                      priority={i < 2}
                    />
                  </div>
                  {/* Floor shadow */}
                  <div className="absolute -bottom-5 left-1/2 h-6 w-4/5 -translate-x-1/2 rounded-[50%] bg-(--color-cocoa-900)/25 blur-md" />

                  {/* Hotspots on the active product */}
                  {isActive &&
                    hotspots.map((h, k) => (
                      <motion.button
                        key={k}
                        type="button"
                        initial={{ opacity: 0, scale: 0 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: 0.6 + k * 0.12, duration: 0.4 }}
                        onMouseEnter={() => setHotspot(k)}
                        onMouseLeave={() => setHotspot(null)}
                        onFocus={() => setHotspot(k)}
                        onBlur={() => setHotspot(null)}
                        onClick={(e) => {
                          e.stopPropagation();
                          setHotspot(hotspot === k ? null : k);
                        }}
                        aria-label={h.label}
                        className="absolute -translate-x-1/2 -translate-y-1/2"
                        style={{ top: h.top, left: h.left }}
                      >
                        <span className="absolute inset-0 rounded-full bg-white/70 animate-ping" />
                        <span className="relative flex h-5 w-5 items-center justify-center rounded-full bg-white/90 shadow">
                          <span className="h-2 w-2 rounded-full bg-(--color-cocoa-800)" />
                        </span>
                        <AnimatePresence>
                          {hotspot === k && (
                            <motion.span
                              initial={{ opacity: 0, x: -6 }}
                              animate={{ opacity: 1, x: 0 }}
                              exit={{ opacity: 0, x: -6 }}
                              className="absolute left-7 top-1/2 -translate-y-1/2 whitespace-nowrap rounded-full bg-(--color-cocoa-900)/85 px-3 py-1 text-xs text-white backdrop-blur"
                            >
                              {h.label}
                            </motion.span>
                          )}
                        </AnimatePresence>
                      </motion.button>
                    ))}
                </motion.div>
              </div>
            );
          })}
        </motion.div>

        {/* Product details (bottom-left) */}
        <div className="relative z-20 mt-8 max-w-sm lg:absolute lg:left-12 lg:bottom-12 lg:mt-0">
          <div className="flex items-center gap-3 text-[11px] uppercase tracking-[0.25em] text-(--color-cocoa-600)">
            <span className="h-px w-8 bg-(--color-cocoa-400)" />
            {t("home.runway.look")} {pad(active + 1)} / {pad(count)}
          </div>
          <AnimatePresence mode="wait">
            <motion.div
              key={current.id}
              initial={{ opacity: 0, clipPath: "inset(0 100% 0 0)" }}
              animate={{ opacity: 1, clipPath: "inset(0 0% 0 0)" }}
              exit={{ opacity: 0, clipPath: "inset(0 0 0 100%)" }}
              transition={{ duration: 0.7, ease: EASE }}
            >
              <h3
                className="mt-3 text-4xl lg:text-5xl italic leading-[1.05] line-clamp-2 text-(--color-cocoa-900)"
                style={{ fontFamily: SERIF }}
              >
                {current.name}
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-(--color-cocoa-700) line-clamp-2">{current.shortDescription}</p>
            </motion.div>
          </AnimatePresence>
          <div className="mt-5 flex items-center gap-3">
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => add(current)}
              className="flex items-center gap-6 rounded-full bg-(--color-cocoa-900) px-6 py-3.5 text-sm font-medium text-white shadow-lg transition-colors hover:bg-(--color-cocoa-700)"
            >
              <span>{addedId === current.id ? t("home.runway.added") : t("home.runway.add")}</span>
              <span className="text-white/70">{formatPrice(current.price * qtyOf(current.id))}</span>
            </motion.button>
            <Link
              href={`/catalogue/${current.id}`}
              className="text-xs uppercase tracking-[0.2em] text-(--color-cocoa-700) underline-offset-4 hover:underline"
            >
              {t("home.runway.view")}
            </Link>
          </div>
        </div>

        {/* Side cards (right) */}
        <div className="absolute right-12 top-1/2 z-20 hidden w-72 -translate-y-1/2 lg:block">
          <AnimatePresence mode="wait">
            <motion.div
              key={active}
              className="flex flex-col gap-3"
              initial="hidden"
              animate="show"
              exit="exit"
              variants={{ show: { transition: { staggerChildren: 0.08 } }, exit: { transition: { staggerChildren: 0.04 } } }}
            >
              {sideCards.map((p, k) => (
                <motion.div
                  key={p.id}
                  variants={{
                    hidden: { opacity: 0, x: 40 },
                    show: { opacity: k === 0 ? 1 : 0.85 - k * 0.15, x: 0, transition: { duration: 0.5, ease: EASE } },
                    exit: { opacity: 0, x: 40, transition: { duration: 0.25 } },
                  }}
                  className="flex gap-3 rounded-2xl bg-white/80 p-3 shadow-sm backdrop-blur"
                >
                  <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-(--color-cocoa-50)">
                    <Image src={imgSrc(p)} alt="" fill sizes="64px" className="object-cover" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] tracking-widest text-(--color-cocoa-400)">
                      {pad(active + 1)}.{k + 1}
                    </p>
                    <p className="truncate text-sm font-medium text-(--color-cocoa-900)">{p.name}</p>
                    <p className="text-xs text-(--color-cocoa-600)">{formatPrice(p.price)}</p>
                    <div className="mt-1.5 flex items-center justify-between">
                      <label className="sr-only" htmlFor={`qty-${p.id}`}>
                        {t("home.runway.qty")}
                      </label>
                      <select
                        id={`qty-${p.id}`}
                        value={qtyOf(p.id)}
                        onChange={(e) => setQty((q) => ({ ...q, [p.id]: Number(e.target.value) }))}
                        className="rounded-full border border-(--color-cocoa-200) bg-transparent px-2 py-0.5 text-xs text-(--color-cocoa-700)"
                      >
                        {Array.from({ length: Math.max(1, Math.min(10, p.stock)) }, (_, n) => (
                          <option key={n + 1} value={n + 1}>
                            {n + 1}
                          </option>
                        ))}
                      </select>
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.85 }}
                        onClick={() => add(p)}
                        aria-label={`${t("home.runway.add")} – ${p.name}`}
                        className="flex h-7 w-7 items-center justify-center rounded-full bg-(--color-cocoa-900) text-white hover:bg-(--color-cocoa-700)"
                      >
                        {addedId === p.id ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                      </motion.button>
                    </div>
                  </div>
                </motion.div>
              ))}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Controls */}
        <div className="relative z-20 mt-8 flex items-center justify-center gap-4 lg:absolute lg:bottom-12 lg:left-1/2 lg:mt-0 lg:-translate-x-1/2">
          <button
            type="button"
            onClick={() => go(-1)}
            disabled={active === 0}
            aria-label={t("home.runway.prev")}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-(--color-cocoa-300) text-(--color-cocoa-800) transition hover:bg-white/60 disabled:opacity-30"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div className="relative h-[2px] w-24 rounded bg-(--color-cocoa-900)/15">
            <motion.div
              className="absolute top-0 h-full rounded bg-(--color-cocoa-900)"
              style={{ width: `${100 / count}%` }}
              animate={{ left: `${(active / count) * 100}%` }}
              transition={{ duration: 0.6, ease: EASE }}
            />
          </div>
          <button
            type="button"
            onClick={() => go(1)}
            disabled={active === count - 1}
            aria-label={t("home.runway.next")}
            className="flex h-11 w-11 items-center justify-center rounded-full bg-(--color-cocoa-900) text-white transition hover:bg-(--color-cocoa-700) disabled:opacity-30"
          >
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {/* Drag hint */}
        <div className="absolute bottom-14 right-28 z-20 hidden items-center gap-3 text-[11px] uppercase tracking-[0.25em] text-(--color-cocoa-600) lg:flex">
          <span className="h-px w-8 bg-(--color-cocoa-400)" />
          {t("home.runway.drag")}
        </div>
      </div>
    </motion.section>
  );
}
