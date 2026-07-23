import { createGameShellController } from "./game-shell.js";
import { getGameBySlug } from "./games.js";

function setupMenu(button, nav) {
  if (!button || !nav) return;

  const setOpen = (open) => {
    button.setAttribute("aria-expanded", String(open));
    nav.dataset.open = String(open);
  };

  button.addEventListener("click", () => {
    setOpen(button.getAttribute("aria-expanded") !== "true");
  });

  nav.addEventListener("click", ({ target }) => {
    if (target instanceof HTMLAnchorElement) setOpen(false);
  });
}

function setupCards(cards, notice) {
  if (!notice) return;

  for (const card of cards) {
    const game = getGameBySlug(card.dataset.gameSlug);
    if (!game) continue;

    card.addEventListener("click", () => {
      notice.textContent = `${game.title} is coming soon.`;
    });
  }
}

function setupGameShell({ shell, frame, status, fallback, fullscreenButton }) {
  if (!shell || !frame || !status || !fallback || !fullscreenButton) return;

  const controller = createGameShellController({
    shell,
    frame,
    status,
    fallback,
    fullscreenButton,
  });

  controller.start();
  fullscreenButton.addEventListener("click", async () => {
    try {
      await controller.enterFullscreen();
    } catch {
      status.textContent = "Fullscreen is unavailable in this browser.";
    }
  });
}

function initialize() {
  setupMenu(
    document.querySelector(".menu-toggle"),
    document.querySelector("#site-nav"),
  );

  setupCards(
    document.querySelectorAll("[data-game-slug]"),
    document.querySelector("[data-notice]"),
  );

  setupGameShell({
    shell: document.querySelector("[data-game-shell]"),
    frame: document.querySelector("[data-game-frame]"),
    status: document.querySelector("[data-game-status]"),
    fallback: document.querySelector("[data-game-fallback]"),
    fullscreenButton: document.querySelector("[data-fullscreen]"),
  });
}

initialize();
