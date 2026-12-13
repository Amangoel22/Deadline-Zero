import { motion, useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";

export default function UnlockCelebration({
  badge,
  close,
}: {
  badge: { title: string; icon: string; requirement: string };
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const reduce = useReducedMotion();
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="achievement-title"
      onClose={close}
      className="m-auto w-[min(90vw,26rem)] rounded-3xl border border-yellow-300/30 bg-[#121614] text-white backdrop:bg-black/80 backdrop:backdrop-blur-sm"
    >
      <div className="relative overflow-hidden p-8 text-center">
        <div className="relative mx-auto my-6 grid size-28 place-items-center rounded-full border border-yellow-200/30 bg-yellow-300/10 shadow-[0_0_60px_#ffd45235]">
          {!reduce &&
            Array.from({ length: 24 }, (_, i) => {
              const angle = (i * Math.PI) / 12,
                radius = 80 + (i % 4) * 16;
              return (
                <motion.span
                  aria-hidden="true"
                  key={i}
                  className="absolute h-3 w-1 rounded-full"
                  style={{ background: ["#cefc76", "#ffda66", "#fff"][i % 3] }}
                  initial={{ opacity: 0 }}
                  animate={{
                    x: Math.cos(angle) * radius,
                    y: Math.sin(angle) * radius,
                    rotate: i * 15 + 90,
                    opacity: [0, 1, 1, 0],
                    scale: [0.5, 1, 0.4],
                  }}
                  transition={{
                    duration: 1.25,
                    delay: 0.12 + (i % 4) * 0.04,
                    ease: "easeOut",
                  }}
                />
              );
            })}
          <motion.span
            aria-hidden="true"
            className="text-6xl"
            initial={reduce ? false : { scale: 0, rotate: -35 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: "spring", stiffness: 220, damping: 12 }}
          >
            {badge.icon}
          </motion.span>
        </div>
        <p className="text-xs font-bold uppercase tracking-widest text-yellow-300">
          Achievement unlocked
        </p>
        <h2 id="achievement-title" className="my-2 text-3xl font-semibold">
          {badge.title}
        </h2>
        <p className="text-neutral-300">{badge.requirement}</p>
        <button
          className="action-primary mt-7 w-full"
          onClick={() => ref.current?.close()}
        >
          Continue
        </button>
      </div>
    </dialog>
  );
}
