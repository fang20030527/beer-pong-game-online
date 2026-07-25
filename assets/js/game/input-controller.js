import { GAME_CONFIG } from "./config.js";

const round = (value) => Math.round(value * 1_000) / 1_000;

function isInteractiveTarget(target) {
  if (typeof target?.closest !== "function") return false;
  return Boolean(target.closest(
    "button, a, input, select, textarea, [role='button'], [contenteditable='true']",
  ));
}

export function createInputController({
  aimSurface,
  chargeButton,
  keyTarget = globalThis.window,
  emit,
} = {}) {
  let aimPointer = null;
  let chargePointer = null;
  let previousPoint = null;
  let keyboardCharging = false;

  function handlePointerDown(event) {
    if (aimPointer !== null || isInteractiveTarget(event.target)) return;
    aimPointer = event.pointerId;
    previousPoint = { x: event.clientX, y: event.clientY };
    aimSurface?.setPointerCapture?.(event.pointerId);
  }

  function handlePointerMove(event) {
    if (event.pointerId !== aimPointer || !previousPoint) return;
    event.preventDefault?.();

    const yaw = round(
      (event.clientX - previousPoint.x) * GAME_CONFIG.aim.sensitivity,
    );
    const pitch = round(
      (previousPoint.y - event.clientY) * GAME_CONFIG.aim.sensitivity,
    );
    previousPoint = { x: event.clientX, y: event.clientY };
    emit({ type: "AIM_DELTA", yaw, pitch });
  }

  function handlePointerUp(event) {
    if (event.pointerId !== aimPointer) return;
    aimSurface?.releasePointerCapture?.(event.pointerId);
    aimPointer = null;
    previousPoint = null;
  }

  function handleChargeStart(event) {
    event.preventDefault?.();
    event.stopPropagation?.();
    if (chargePointer !== null) return;
    chargePointer = event.pointerId;
    chargeButton?.setPointerCapture?.(event.pointerId);
    emit({ type: "START_CHARGE" });
  }

  function handleChargeEnd(event) {
    event.preventDefault?.();
    event.stopPropagation?.();
    if (event.pointerId !== chargePointer) return;
    chargeButton?.releasePointerCapture?.(event.pointerId);
    chargePointer = null;
    emit({ type: "RELEASE_THROW" });
  }

  function handleKeyDown(event) {
    if (
      event.code !== "Space"
      || event.repeat
      || keyboardCharging
    ) {
      return;
    }
    event.preventDefault?.();
    keyboardCharging = true;
    emit({ type: "START_CHARGE" });
  }

  function handleKeyUp(event) {
    if (event.code !== "Space" || !keyboardCharging) return;
    event.preventDefault?.();
    keyboardCharging = false;
    emit({ type: "RELEASE_THROW" });
  }

  return {
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handleChargeStart,
    handleChargeEnd,
    handleKeyDown,
    handleKeyUp,
    attach() {
      aimSurface?.addEventListener("pointerdown", handlePointerDown);
      aimSurface?.addEventListener("pointermove", handlePointerMove, {
        passive: false,
      });
      aimSurface?.addEventListener("pointerup", handlePointerUp);
      aimSurface?.addEventListener("pointercancel", handlePointerUp);
      chargeButton?.addEventListener("pointerdown", handleChargeStart);
      chargeButton?.addEventListener("pointerup", handleChargeEnd);
      chargeButton?.addEventListener("pointercancel", handleChargeEnd);
      keyTarget?.addEventListener("keydown", handleKeyDown);
      keyTarget?.addEventListener("keyup", handleKeyUp);
    },
    detach() {
      aimSurface?.removeEventListener("pointerdown", handlePointerDown);
      aimSurface?.removeEventListener("pointermove", handlePointerMove);
      aimSurface?.removeEventListener("pointerup", handlePointerUp);
      aimSurface?.removeEventListener("pointercancel", handlePointerUp);
      chargeButton?.removeEventListener("pointerdown", handleChargeStart);
      chargeButton?.removeEventListener("pointerup", handleChargeEnd);
      chargeButton?.removeEventListener("pointercancel", handleChargeEnd);
      keyTarget?.removeEventListener("keydown", handleKeyDown);
      keyTarget?.removeEventListener("keyup", handleKeyUp);
    },
  };
}
