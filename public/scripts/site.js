(() => {
  "use strict";

  const header = document.querySelector("#site-nav");
  const menuButton = document.querySelector(".nav-toggle");
  const navigation = document.querySelector("#primary-nav");
  let scrollQueued = false;

  const updateHeader = () => {
    header?.classList.toggle("is-scrolled", window.scrollY > 24);
    scrollQueued = false;
  };

  window.addEventListener("scroll", () => {
    if (!scrollQueued) {
      window.requestAnimationFrame(updateHeader);
      scrollQueued = true;
    }
  }, { passive: true });
  updateHeader();

  const closeMenu = () => {
    menuButton?.setAttribute("aria-expanded", "false");
    menuButton?.setAttribute("aria-label", "Open navigation");
    navigation?.classList.remove("is-open");
    header?.classList.remove("menu-open");
  };

  menuButton?.addEventListener("click", () => {
    const expanded = menuButton.getAttribute("aria-expanded") === "true";
    menuButton.setAttribute("aria-expanded", String(!expanded));
    menuButton.setAttribute("aria-label", expanded ? "Open navigation" : "Close navigation");
    navigation?.classList.toggle("is-open", !expanded);
    header?.classList.toggle("menu-open", !expanded);
  });

  navigation?.querySelectorAll("a").forEach(link => link.addEventListener("click", closeMenu));
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") closeMenu();
  });

  // The intro is decorative only: content remains visible even if JavaScript fails.
  const loader = document.querySelector("#site-loader");
  if (loader) {
    const removeLoader = () => {
      loader.classList.add("is-done");
      window.setTimeout(() => loader.remove(), 650);
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      loader.remove();
    } else {
      window.setTimeout(removeLoader, 900);
    }
  }
})();