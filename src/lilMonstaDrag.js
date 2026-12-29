import struggleSheetUrl from "./assets/icons/lilmonsta-struggle-sheet.png";

const FRAME_COUNT = 4;
const FRAME_SEQUENCE = [0, 1, 2, 3, 0, 2, 1, 3];
const DEFAULT_SPRITE_SIZE = 74;

// Preload the 4-frame sprite sheet so the very first drag has zero decode flash
if (typeof Image !== "undefined" && struggleSheetUrl) {
  const preload = new Image();
  preload.src = struggleSheetUrl;
}

// Hat-top anchor aligned in src/assets/icons/lilmonsta-struggle-sheet.png (256x256 per frame)
// Sprite visible width fills ~87.5% of frame (224/256), while resting lilmonsta.png fills ~62.2%.
const SPRITE_ANCHOR_X = 0.5;
const SPRITE_ANCHOR_Y = 0.2;
// Resting perch icon anchor & exact visual scale ratio so handoff is 1:1 seamless
const PERCH_ANCHOR_X = 0.51;
const PERCH_ANCHOR_Y = 0.25;
const SPRITE_TO_PERCH_RATIO = 0.622 / 0.875; // ~0.711

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

// Short-lived handoff marker so the receiving player plays a silky settle
// instead of fading in from opacity: 0 when Lil' Monsta is dropped onto it.
let pendingSettledDrop = null;

export function markLilMonstaDroppedOn(playerIndex) {
  pendingSettledDrop = {
    playerIndex,
    expiresAt: performance.now() + 600,
  };
}

export function consumeLilMonstaDroppedOn(playerIndex) {
  if (!pendingSettledDrop) return false;
  const matched =
    pendingSettledDrop.playerIndex === playerIndex &&
    performance.now() <= pendingSettledDrop.expiresAt;
  if (matched) {
    pendingSettledDrop = null;
  }
  return matched;
}

/**
 * Create an interactive Lil' Monsta drag ghost anchored at the crown of its hat.
 * Uses a 4-frame hand-drawn panicked dangling sprite sheet with velocity-driven
 * pendulum swing, subtle panicked shiver, elastic pickup, and smooth cancel return.
 */
export function createLilMonstaDragGhost({
  iconUrl,
  useSpriteSheet = true,
  x,
  y,
  spriteSize = DEFAULT_SPRITE_SIZE,
} = {}) {
  const reducedMotion = prefersReducedMotion();
  const baseSize = Math.max(56, Math.round(spriteSize || DEFAULT_SPRITE_SIZE));
  const useAnimatedSheet = Boolean(useSpriteSheet && struggleSheetUrl);

  const rootEl = document.createElement("div");
  rootEl.className = useAnimatedSheet
    ? "lilmonsta-drag-ghost is-sprite-ghost"
    : "lilmonsta-drag-ghost";
  rootEl.style.width = `${baseSize}px`;
  rootEl.style.height = `${baseSize}px`;
  rootEl.style.left = `${x}px`;
  rootEl.style.top = `${y}px`;
  rootEl.style.transform = `translate(${-baseSize * SPRITE_ANCHOR_X}px, ${
    -baseSize * SPRITE_ANCHOR_Y
  }px)`;

  const bodyEl = document.createElement("div");
  bodyEl.className = "lilmonsta-drag-body";
  bodyEl.style.transformOrigin = `${SPRITE_ANCHOR_X * 100}% ${
    SPRITE_ANCHOR_Y * 100
  }%`;

  let spriteEl = null;
  if (useAnimatedSheet) {
    spriteEl = document.createElement("div");
    spriteEl.className = "lilmonsta-drag-sprite";
    spriteEl.style.backgroundImage = `url("${struggleSheetUrl}")`;
    spriteEl.style.backgroundPosition = "0% 0%";
    bodyEl.appendChild(spriteEl);
  } else {
    const img = document.createElement("img");
    img.className = "lilmonsta-drag-ghost-icon";
    img.src = iconUrl;
    img.alt = "小怪宝";
    img.draggable = false;
    bodyEl.appendChild(img);
  }

  rootEl.appendChild(bodyEl);
  document.body.appendChild(rootEl);

  let destroyed = false;
  let rafId = 0;
  let startTime = performance.now();
  let lastTime = startTime;

  let currentX = x;
  let currentY = y;
  let targetX = x;
  let targetY = y;
  let prevTargetX = x;
  let prevTargetY = y;

  let velX = 0;
  let velY = 0;
  let swingAngle = 0;
  let swingVel = 0;
  let liftProgress = 0;
  let liftVel = 0;
  let framePhase = 0;
  let lastFrameIndex = -1;

  // Flight animation state (used for both cancel return and smooth drop settle)
  let flying = false;
  let flightMode = "return"; // "return" | "drop"
  let flightStartTime = 0;
  let flightDuration = 220;
  let flightFromX = x;
  let flightFromY = y;
  let flightToX = x;
  let flightToY = y;
  let flightTargetScale = 0.85;
  let flightCtrlY = y;
  let onFlightDone = null;

  const setFrame = (frameIndex) => {
    if (!spriteEl || frameIndex === lastFrameIndex) return;
    lastFrameIndex = frameIndex;
    const pct = (frameIndex / (FRAME_COUNT - 1)) * 100;
    spriteEl.style.backgroundPosition = `${pct}% 0%`;
  };

  setFrame(0);

  const applyTransform = (scaleX, scaleY, angleRad, jitterX, jitterY) => {
    const deg = (angleRad * 180) / Math.PI;
    bodyEl.style.transform = `translate3d(${jitterX.toFixed(
      2,
    )}px, ${jitterY.toFixed(2)}px, 0) rotate(${deg.toFixed(
      2,
    )}deg) scale(${scaleX.toFixed(3)}, ${scaleY.toFixed(3)})`;
  };

  const tick = (now) => {
    if (destroyed) return;
    const dt = clamp((now - lastTime) / 1000, 0.001, 0.05);
    lastTime = now;
    const elapsedSec = (now - startTime) / 1000;

    if (flying) {
      const t = clamp((now - flightStartTime) / flightDuration, 0, 1);

      if (flightMode === "drop") {
        // Soft, buoyant landing curve: glides smoothly and decelerates gently
        // right before touching down instead of slamming down at peak speed.
        const u = 1 - Math.pow(1 - t, 2.2);
        const inv = 1 - u;
        currentX = flightFromX + (flightToX - flightFromX) * u;
        currentY =
          inv * inv * flightFromY +
          2 * inv * u * flightCtrlY +
          u * u * flightToY;

        swingAngle *= Math.pow(0.025, dt);
        const baseScale = 1 + (flightTargetScale - 1) * u;

        if (t > 0.52) {
          setFrame(3);
        } else {
          framePhase += dt * (9.5 * (1 - u * 0.45));
          setFrame(
            FRAME_SEQUENCE[Math.floor(framePhase) % FRAME_SEQUENCE.length],
          );
        }
        applyTransform(baseScale, baseScale, swingAngle * (1 - u), 0, 0);

        rootEl.style.left = `${currentX}px`;
        rootEl.style.top = `${currentY}px`;
      } else {
        // Cancel return: smooth arc glide back to original perch
        const ease = 1 - Math.pow(1 - t, 3);
        const arcLift = Math.sin(t * Math.PI) * 5;
        currentX = flightFromX + (flightToX - flightFromX) * ease;
        currentY = flightFromY + (flightToY - flightFromY) * ease - arcLift;
        rootEl.style.left = `${currentX}px`;
        rootEl.style.top = `${currentY}px`;

        swingAngle *= Math.pow(0.025, dt);
        const baseScale = 1 + (flightTargetScale - 1) * ease;
        if (t > 0.65) {
          setFrame(3);
        } else {
          framePhase += dt * (8.5 * (1 - ease * 0.55));
          setFrame(
            FRAME_SEQUENCE[Math.floor(framePhase) % FRAME_SEQUENCE.length],
          );
        }
        applyTransform(baseScale, baseScale, swingAngle, 0, 0);
      }

      if (t >= 1) {
        const done = onFlightDone;
        onFlightDone = null;
        if (typeof done === "function") done();
        // Keep ghost on screen for 1 frame while Vue mounts the target perch
        // so there is zero blank-frame flicker on handoff.
        rafId = window.requestAnimationFrame(() => {
          rafId = 0;
          destroy();
        });
        return;
      }
    } else {
      const instVx = (targetX - prevTargetX) / dt;
      const instVy = (targetY - prevTargetY) / dt;
      prevTargetX = targetX;
      prevTargetY = targetY;

      const velAlpha = 1 - Math.exp(-dt * 18);
      velX += (instVx - velX) * velAlpha;
      velY += (instVy - velY) * velAlpha;

      currentX = targetX;
      currentY = targetY;
      rootEl.style.left = `${currentX}px`;
      rootEl.style.top = `${currentY}px`;

      // Second-order pendulum swing anchored at the hat crown
      const targetSwing = clamp(-velX * 0.00038, -0.34, 0.34);
      const swingAcc = (targetSwing - swingAngle) * 145 - swingVel * 14;
      swingVel += swingAcc * dt;
      swingAngle = clamp(swingAngle + swingVel * dt, -0.4, 0.4);

      // Brief elastic stretch on initial pinch pickup
      const liftAcc = (1 - liftProgress) * 230 - liftVel * 15;
      liftVel += liftAcc * dt;
      liftProgress += liftVel * dt;
      const overshoot = Math.max(0, liftProgress - 1);
      const scaleX = 1 - overshoot * 0.14;
      const scaleY = 1 + overshoot * 0.18;

      // Speed up panicked flapping slightly when moved quickly
      const speed = Math.hypot(velX, velY);
      const fps = clamp(9.5 + speed * 0.0045, 9.5, 14.5);
      framePhase += dt * fps;
      setFrame(FRAME_SEQUENCE[Math.floor(framePhase) % FRAME_SEQUENCE.length]);

      // Cute micro-shiver so it feels genuinely startled while dangling
      const shiverX = Math.sin(elapsedSec * 36) * 0.65;
      const shiverY = Math.cos(elapsedSec * 29) * 0.45;
      const shiverAngle = Math.sin(elapsedSec * 24) * 0.022;

      applyTransform(
        scaleX,
        scaleY,
        swingAngle + shiverAngle,
        shiverX,
        shiverY,
      );
    }

    rafId = window.requestAnimationFrame(tick);
  };

  if (!reducedMotion) {
    rafId = window.requestAnimationFrame(tick);
  }

  function updatePointer(nextX, nextY) {
    if (destroyed || flying) return;
    targetX = nextX;
    targetY = nextY;
    if (reducedMotion) {
      currentX = nextX;
      currentY = nextY;
      rootEl.style.left = `${nextX}px`;
      rootEl.style.top = `${nextY}px`;
    }
  }

  function startFlight(perchRect, mode, done) {
    if (destroyed) {
      if (typeof done === "function") done();
      return;
    }
    if (
      reducedMotion ||
      !perchRect ||
      perchRect.width <= 0 ||
      perchRect.height <= 0
    ) {
      destroy();
      if (typeof done === "function") done();
      return;
    }
    flying = true;
    flightMode = mode;
    flightStartTime = performance.now();
    flightFromX = currentX;
    flightFromY = currentY;
    flightToX = perchRect.left + perchRect.width * PERCH_ANCHOR_X;
    flightToY = perchRect.top + perchRect.height * PERCH_ANCHOR_Y;
    const dist = Math.hypot(flightToX - flightFromX, flightToY - flightFromY);
    flightDuration =
      mode === "drop"
        ? clamp(210 + dist * 0.14, 215, 275)
        : clamp(160 + dist * 0.2, 170, 260);
    const arcLift = clamp(perchRect.height * 0.18, 8, 13);
    flightCtrlY = Math.min(flightFromY, flightToY) - arcLift;
    flightTargetScale = clamp(
      (perchRect.width * SPRITE_TO_PERCH_RATIO) / baseSize,
      0.45,
      1.25,
    );
    onFlightDone = done;
  }

  function returnTo(perchRect, done) {
    startFlight(perchRect, "return", done);
  }

  function dropTo(perchRect, done) {
    startFlight(perchRect, "drop", done);
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (rootEl.parentNode) {
      rootEl.parentNode.removeChild(rootEl);
    }
  }

  return {
    updatePointer,
    returnTo,
    dropTo,
    destroy,
  };
}
