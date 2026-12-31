// Footer year
document.getElementById("year").textContent = new Date().getFullYear();

// Mobile menu toggle
const hamburger = document.querySelector(".hamburger");
const mobileMenu = document.getElementById("mobileMenu");

if (hamburger && mobileMenu) {
  hamburger.addEventListener("click", () => {
    const isOpen = hamburger.getAttribute("aria-expanded") === "true";
    hamburger.setAttribute("aria-expanded", String(!isOpen));
    mobileMenu.hidden = isOpen;
  });

  // Close menu on link click
  mobileMenu.querySelectorAll("a, button").forEach((link) => {
    link.addEventListener("click", () => {
      hamburger.setAttribute("aria-expanded", "false");
      mobileMenu.hidden = true;
    });
  });
}

// Recent closings: show the first eight, reveal the rest on request
const closed = document.getElementById("closedHomes");
const showAll = document.getElementById("showAll");
if (closed && showAll) {
  closed.classList.add("is-short");
  showAll.hidden = false;
  showAll.addEventListener("click", () => {
    const next = closed.children[8];
    closed.classList.remove("is-short");
    showAll.hidden = true;
    next.setAttribute("tabindex", next.matches("a") ? "0" : "-1");
    next.focus({ preventScroll: true });
  });
}

// Contact form -> mailto
const form = document.getElementById("contactForm");
if (form) {
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const data = new FormData(e.target);
    const name = (data.get("name") || "").toString().trim();
    const phone = (data.get("phone") || "").toString().trim();
    const email = (data.get("email") || "").toString().trim();
    const message = (data.get("message") || "").toString().trim();

    const toEmail = "missywagner@kw.com";
    const subject = encodeURIComponent("New message from MissyWagnerRE.com");
    const body = encodeURIComponent(
      `Name: ${name}\nPhone: ${phone}\nEmail: ${email}\n\nMessage:\n${message}\n`
    );

    window.location.href = `mailto:${toEmail}?subject=${subject}&body=${body}`;
  });
}

// Phone call bar: stay out of the way while the hero buttons are on screen
const callbar = document.querySelector(".callbar");
const heroActions = document.querySelector(".hero-actions");
if (callbar && heroActions && "IntersectionObserver" in window) {
  new IntersectionObserver(([entry]) => {
    callbar.classList.toggle("is-off", entry.isIntersecting);
  }).observe(heroActions);
}

// Rentals sample: a simple prompt, not real security
const rentalsGate = document.getElementById("rentalsGate");
if (rentalsGate) {
  const pass = document.getElementById("rentalsPass");
  const error = document.getElementById("rentalsError");
  document.querySelectorAll("[data-rentals]").forEach((button) => button.addEventListener("click", () => {
    pass.value = "";
    error.textContent = "";
    rentalsGate.showModal();
    pass.focus();
  }));
  document.getElementById("rentalsClose").addEventListener("click", () => rentalsGate.close());
  document.getElementById("rentalsForm").addEventListener("submit", (e) => {
    e.preventDefault();
    if (pass.value.trim() === "capecod") {
      window.location.href = "rentals/";
    } else {
      error.textContent = "That password did not match. Try again.";
      pass.select();
    }
  });
}
