"use client";

const COLORS = ["#7a1f2b", "#ffb285", "#fdf6ee", "#50131d", "#e8743b"];

/** Small burst for a single completion. */
export async function celebrate() {
  const confetti = (await import("canvas-confetti")).default;
  confetti({ particleCount: 90, spread: 70, origin: { y: 0.7 }, colors: COLORS });
}

/** Big burst for finishing a whole lesson (video + task). */
export async function celebrateBig() {
  const confetti = (await import("canvas-confetti")).default;
  const end = Date.now() + 1400;
  (function frame() {
    confetti({ particleCount: 6, angle: 60, spread: 60, origin: { x: 0, y: 0.8 }, colors: COLORS });
    confetti({ particleCount: 6, angle: 120, spread: 60, origin: { x: 1, y: 0.8 }, colors: COLORS });
    if (Date.now() < end) requestAnimationFrame(frame);
  })();
}
