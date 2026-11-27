"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type MotionValue,
  type PanInfo,
} from "framer-motion";
import { ArrowLeft, ArrowRight, Hand, Pause, Play } from "lucide-react";
import { useTranslation } from "@/context/TranslationContext";

/* ------------------------------------------------------------------ */
/* Scenes: the journey from cocoa pod to finished product              */
/* ------------------------------------------------------------------ */
const SCENES = [
  {
    key: "pod",
    image: "/hero/hero_pod.jpg",
    swirl: "M1550 760 C1300 640 1080 760 1040 560 S1240 220 1480 300 S1640 520 1500 600",
  },
  {
    key: "beans",
    image: "/hero/hero_beans.jpg",
    swirl: "M760 820 C900 560 1160 760 1240 520 S1080 160 1300 120 S1600 260 1560 460",
  },
  {
    key: "craft",
    image: "/hero/hero_pour.jpg",
    swirl: "M1100 -40 C1000 220 1260 300 1180 520 S900 760 1120 900",
  },
  {
    key: "treasure",
    image: "/hero/hero_reveal.jpg",
    swirl: "M700 760 C900 840 1200 820 1380 700 S1620 420 1480 260",
  },
] as const;

const DURATION = 6500; // ms per scene
const SERIF = "var(--font-instrument-serif), Georgia, serif";
const EASE = [0.22, 1, 0.36, 1] as const;
const GOLD = "#d4a853";
const pad = (n: number) => n.toString().padStart(2, "0");

/* Deterministic decoration layouts (no Math.random → no hydration mismatch) */
const BEANS = [
  { top: "14%", left: "6%", size: 26, depth: 0.5, rot: -25, dur: 7, blur: 0 },
  { top: "68%", left: "3%", size: 54, depth: 1.3, rot: 35, dur: 9, blur: 3 },
  { top: "8%", left: "46%", size: 20, depth: 0.35, rot: 60, dur: 8, blur: 1 },
  { top: "78%", left: "40%", size: 30, depth: 0.7, rot: -60, dur: 6.5, blur: 0 },
  { top: "20%", left: "88%", size: 34, depth: 0.9, rot: 15, dur: 7.5, blur: 0 },
  { top: "84%", left: "86%", size: 64, depth: 1.5, rot: -10, dur: 10, blur: 4 },
  { top: "44%", left: "94%", size: 18, depth: 0.3, rot: 80, dur: 6, blur: 1 },
  { top: "40%", left: "30%", size: 16, depth: 0.25, rot: -40, dur: 8.5, blur: 2 },
];
const SPARKS = Array.from({ length: 26 }, (_, i) => ({
  left: `${(i * 37 + 11) % 100}%`,
  delay: (i * 0.73) % 7,
  dur: 6 + (i % 5),
  size: 2 + (i % 3),
}));

/* ------------------------------------------------------------------ */

function Bean({ size, rot }: { size: number; rot: number }) {
  return (
    <svg viewBox="0 0 40 60" width={size} height={size * 1.5} style={{ transform: `rotate(${rot}deg)` }} aria-hidden>
      <ellipse cx="20" cy="30" rx="17" ry="27" fill="url(#hero-bean-grad)" />
      <path d="M20 5 C14 20 26 40 20 55" stroke="#1f0f06" strokeWidth="2.6" fill="none" strokeLinecap="round" opacity="0.85" />
      <ellipse cx="12.5" cy="20" rx="3.5" ry="9" fill="#fff" opacity="0.14" />
    </svg>
  );
}

function FloatingBean({
  b,
  mx,
  my,
  drag,
}: {
  b: (typeof BEANS)[number];
  mx: MotionValue<number>;
  my: MotionValue<number>;
  drag: MotionValue<number>;
}) {
  const x = useTransform([mx, drag], ([m, d]) => (m as number) * 60 * b.depth + (d as number) * 0.6 * b.depth);
  const y = useTransform(my, (m) => m * 40 * b.depth);
  return (
    <motion.div className="absolute" style={{ top: b.top, left: b.left, x, y, filter: b.blur ? `blur(${b.blur}px)` : undefined }}>
      <motion.div
        animate={{ y: [0, -18, 0], rotate: [0, 12, 0] }}
        transition={{ duration: b.dur, repeat: Infinity, ease: "easeInOut" }}
      >
        <Bean size={b.size} rot={b.rot} />
      </motion.div>
    </motion.div>
  );
}

export function Hero() {
  const { t } = useTranslation();
  const reduced = !!useReducedMotion();
  const [[index, dir], setScene] = useState<[number, number]>([0, 1]);
  const [paused, setPaused] = useState(false);
  const dragging = useRef(false);
  const sectionRef = useRef<HTMLElement>(null);

  const total = SCENES.length;
  const goTo = useCallback(
    (i: number, d?: number) =>
      setScene(([cur]) => {
        const nextIndex = (i + total) % total;
        return [nextIndex, d ?? (nextIndex > cur ? 1 : -1)];
      }),
    [total]
  );
  const next = useCallback(() => setScene(([cur]) => [(cur + 1) % total, 1]), [total]);
  const prev = useCallback(() => setScene(([cur]) => [(cur - 1 + total) % total, -1]), [total]);

  // Pointer parallax
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const mx = useSpring(rawX, { stiffness: 60, damping: 20 });
  const my = useSpring(rawY, { stiffness: 60, damping: 20 });
  const dragX = useMotionValue(0);
  const imgX = useTransform(mx, (v) => v * -24);
  const imgY = useTransform(my, (v) => v * -16);

  // Horizontal trackpad / shift+wheel swipes
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    let acc = 0;
    let lockedUntil = 0;
    const onWheel = (e: WheelEvent) => {
      const dx = e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX;
      if (Math.abs(dx) <= Math.abs(e.deltaY) && !e.shiftKey) return; // vertical scroll → page
      e.preventDefault();
      const now = performance.now();
      if (now < lockedUntil) return;
      acc += dx;
      if (Math.abs(acc) < 40) return;
      if (acc > 0) next();
      else prev();
      acc = 0;
      lockedUntil = now + 800;
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [next, prev]);

  const onDragEnd = (_: unknown, info: PanInfo) => {
    const swipe = info.offset.x + info.velocity.x * 0.25;
    if (swipe < -70) next();
    else if (swipe > 70) prev();
    setTimeout(() => (dragging.current = false), 50);
  };

  const scene = SCENES[index];
  const title = t(`hero.anim.scenes.${scene.key}.title`);

  return (
    <section
      ref={sectionRef}
      aria-roledescription="carousel"
      aria-label={t("hero.anim.eyebrow")}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") next();
        if (e.key === "ArrowLeft") prev();
      }}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        rawX.set((e.clientX - r.left) / r.width - 0.5);
        rawY.set((e.clientY - r.top) / r.height - 0.5);
      }}
      className="relative h-[calc(100svh-5rem)] min-h-[560px] max-h-[980px] w-full overflow-hidden bg-[#140a04] text-white outline-none select-none"
    >
      <svg width="0" height="0" className="absolute" aria-hidden>
        <defs>
          <radialGradient id="hero-bean-grad" cx="35%" cy="30%" r="75%">
            <stop offset="0%" stopColor="#b07a52" />
            <stop offset="55%" stopColor="#6b3c22" />
            <stop offset="100%" stopColor="#2a150a" />
          </radialGradient>
        </defs>
      </svg>

      {/* ---------- Swipeable image stage ---------- */}
      <motion.div
        drag="x"
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.18}
        onDragStart={() => (dragging.current = true)}
        onDragEnd={onDragEnd}
        style={{ x: dragX }}
        className="absolute inset-0 cursor-grab active:cursor-grabbing touch-pan-y"
      >
        <motion.div className="absolute -inset-8" style={reduced ? undefined : { x: imgX, y: imgY }}>
          <AnimatePresence initial={false} custom={dir}>
            <motion.div
              key={scene.key}
              custom={dir}
              className="absolute inset-0"
              initial={{ opacity: 0, scale: 1.18, x: `${dir * 8}%`, filter: "blur(10px)" }}
              animate={{ opacity: 1, scale: 1.02, x: "0%", filter: "blur(0px)" }}
              exit={{ opacity: 0, scale: 1.06, x: `${dir * -6}%`, filter: "blur(8px)" }}
              transition={{
                opacity: { duration: 1.1, ease: EASE },
                x: { duration: 1.4, ease: EASE },
                filter: { duration: 1.1 },
                scale: reduced ? { duration: 1 } : { duration: DURATION / 1000 + 1.5, ease: "linear" },
              }}
            >
              <Image
                src={scene.image}
                alt={t(`hero.anim.scenes.${scene.key}.label`)}
                fill
                priority={index === 0}
                sizes="100vw"
                draggable={false}
                className="object-cover object-[70%_center] md:object-center"
              />
            </motion.div>
          </AnimatePresence>
        </motion.div>
      </motion.div>

      {/* ---------- Readability overlays ---------- */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#140a04]/90 via-[#140a04]/45 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-[#140a04] via-[#140a04]/50 to-transparent md:h-1/2" />

      {!reduced && (
        <>
          {/* Smoke */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden mix-blend-screen">
            <div className="hero-smoke absolute -left-1/4 top-1/4 h-[60vh] w-[70vw]" />
            <div className="hero-smoke hero-smoke--2 absolute right-[-20%] top-[-10%] h-[55vh] w-[60vw]" />
            <div className="hero-smoke hero-smoke--3 absolute bottom-[-25%] left-1/3 h-[50vh] w-[60vw]" />
          </div>

          {/* Molten chocolate swirl, redrawn on every scene */}
          <svg
            className="pointer-events-none absolute inset-0 h-full w-full"
            viewBox="0 0 1600 900"
            preserveAspectRatio="xMidYMid slice"
            aria-hidden
          >
            <defs>
              <linearGradient id="hero-swirl" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor={GOLD} stopOpacity="0" />
                <stop offset="35%" stopColor={GOLD} stopOpacity="0.9" />
                <stop offset="70%" stopColor="#9c6644" stopOpacity="0.8" />
                <stop offset="100%" stopColor="#5a3825" stopOpacity="0" />
              </linearGradient>
            </defs>
            <AnimatePresence>
              <motion.path
                key={scene.key}
                d={scene.swirl}
                fill="none"
                stroke="url(#hero-swirl)"
                strokeWidth={5}
                strokeLinecap="round"
                style={{ filter: `drop-shadow(0 0 10px ${GOLD}88)` }}
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: [0, 1, 1, 0.35] }}
                exit={{ opacity: 0 }}
                transition={{ pathLength: { duration: 2.4, ease: EASE, delay: 0.3 }, opacity: { duration: 4, times: [0, 0.1, 0.6, 1] } }}
              />
            </AnimatePresence>
          </svg>

          {/* Floating cocoa beans (pointer + swipe parallax) */}
          <div className="pointer-events-none absolute inset-0">
            {BEANS.map((b, i) => (
              <FloatingBean key={i} b={b} mx={mx} my={my} drag={dragX} />
            ))}
          </div>

          {/* Rising golden sparks */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            {SPARKS.map((s, i) => (
              <span
                key={i}
                className="hero-spark absolute bottom-[-12px] rounded-full"
                style={{
                  left: s.left,
                  width: s.size,
                  height: s.size,
                  animationDelay: `${s.delay}s`,
                  animationDuration: `${s.dur}s`,
                }}
              />
            ))}
          </div>
        </>
      )}

      {/* ---------- Copy ---------- */}
      <div className="pointer-events-none relative z-10 mx-auto flex h-full max-w-7xl flex-col justify-end px-5 pb-36 sm:px-8 md:justify-center md:pb-24">
        <div className="max-w-2xl">
          <p className="text-[11px] uppercase tracking-[0.3em] sm:text-xs" style={{ color: GOLD }}>
            {t("hero.anim.eyebrow")}
          </p>

          <AnimatePresence mode="wait">
            <motion.div key={scene.key} exit={{ opacity: 0, y: -16, transition: { duration: 0.35 } }}>
              <motion.p
                className="mt-5 flex items-center gap-3 text-sm uppercase tracking-[0.25em] text-white/70"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.6, ease: EASE }}
              >
                <span className="text-white">{pad(index + 1)}</span>
                <span className="h-px w-10" style={{ background: GOLD }} />
                {t(`hero.anim.scenes.${scene.key}.label`)}
              </motion.p>

              <h1
                className="mt-4 text-[2.6rem] leading-[1.02] sm:text-6xl lg:text-7xl"
                style={{ fontFamily: SERIF }}
              >
                {title.split(" ").map((word, i) => (
                  <span key={`${word}-${i}`} className="mr-[0.25em] inline-block overflow-hidden pb-1 align-bottom">
                    <motion.span
                      className="inline-block"
                      initial={{ y: "110%" }}
                      animate={{ y: "0%" }}
                      transition={{ duration: 0.8, ease: EASE, delay: 0.15 + i * 0.06 }}
                    >
                      {word}
                    </motion.span>
                  </span>
                ))}
              </h1>

              <motion.p
                className="mt-5 max-w-xl text-base font-light leading-relaxed text-white/80 sm:text-lg"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, ease: EASE, delay: 0.45 }}
              >
                {t(`hero.anim.scenes.${scene.key}.text`)}
              </motion.p>
            </motion.div>
          </AnimatePresence>

          <div className="pointer-events-auto mt-8 flex flex-col gap-3 sm:flex-row sm:gap-4">
            <Link
              href="/catalogue"
              className="inline-flex items-center justify-center rounded-full bg-accent px-8 py-4 text-base font-bold text-white shadow-lg shadow-black/30 transition-all hover:-translate-y-0.5 hover:bg-accent-secondary"
            >
              {t("hero.shop_now")}
              <ArrowRight className="ml-2 h-5 w-5" />
            </Link>
            <Link
              href="#bestsellers"
              className="inline-flex items-center justify-center rounded-full border border-white/30 px-8 py-4 text-base font-bold text-white backdrop-blur-sm transition-colors hover:bg-white/10"
            >
              {t("hero.explore_bestsellers")}
            </Link>
          </div>
        </div>
      </div>

      {/* ---------- Controls ---------- */}
      <div className="absolute inset-x-0 bottom-0 z-20">
        <div className="mx-auto flex max-w-7xl items-end gap-4 px-5 pb-6 pr-24 sm:gap-6 sm:px-8 sm:pb-8 sm:pr-24 xl:pr-8">
          <div className="flex flex-1 gap-2 sm:gap-4">
            {SCENES.map((s, i) => (
              <button
                key={s.key}
                type="button"
                onClick={() => goTo(i)}
                aria-label={t(`hero.anim.scenes.${s.key}.label`)}
                aria-current={i === index}
                className="group flex-1 py-2 text-left"
              >
                <div className="h-[2px] overflow-hidden rounded bg-white/20">
                  {i < index && <div className="h-full w-full" style={{ background: GOLD }} />}
                  {i === index && (
                    <div
                      key={`bar-${index}`}
                      className="h-full w-full origin-left"
                      style={{
                        background: GOLD,
                        animation: `hero-progress ${DURATION}ms linear forwards`,
                        animationPlayState: paused ? "paused" : "running",
                      }}
                      onAnimationEnd={next}
                    />
                  )}
                </div>
                <span
                  className={`mt-2 hidden text-[11px] uppercase tracking-[0.2em] transition-colors sm:block ${
                    i === index ? "text-white" : "text-white/45 group-hover:text-white/80"
                  }`}
                >
                  {pad(i + 1)} · {t(`hero.anim.scenes.${s.key}.label`)}
                </span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <span className="mr-2 hidden items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-white/55 lg:flex">
              <motion.span animate={{ x: [-4, 4, -4] }} transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}>
                <Hand className="h-4 w-4" />
              </motion.span>
              {t("hero.anim.swipe")}
            </span>
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              aria-label={paused ? t("hero.anim.play") : t("hero.anim.pause")}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/25 text-white transition hover:bg-white/10"
            >
              {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={prev}
              aria-label={t("hero.anim.prev")}
              className="hidden h-10 w-10 items-center justify-center rounded-full border border-white/25 text-white transition hover:bg-white/10 sm:flex"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={next}
              aria-label={t("hero.anim.next")}
              className="hidden h-10 w-10 items-center justify-center rounded-full bg-accent text-white transition hover:bg-accent-secondary sm:flex"
            >
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
