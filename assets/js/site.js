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

function setupGameShell({
  shell,
  status,
  fallback,
  loading,
  retryButton,
  fullscreenButton,
}) {
  if (
    !shell
    || !status
    || !fallback
    || !loading
    || !retryButton
    || !fullscreenButton
  ) {
    return;
  }

  const controller = createGameShellController({
    host: shell,
    status,
    fallback,
    loading,
    retryButton,
    fullscreenButton,
    mount: (host) => {
      if (!globalThis.BeerPongGame?.mount) {
        throw new Error("Game bundle is unavailable.");
      }
      return globalThis.BeerPongGame.mount(host);
    },
  });

  controller.start();
  retryButton.addEventListener("click", () => controller.start());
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
    status: document.querySelector("[data-game-status]"),
    fallback: document.querySelector("[data-game-fallback]"),
    loading: document.querySelector("[data-game-load]"),
    retryButton: document.querySelector("[data-game-retry]"),
    fullscreenButton: document.querySelector("[data-fullscreen]"),
  });
}

initialize();
