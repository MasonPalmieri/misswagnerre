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

// Contact form -> FormSubmit (Mason's relay, copied to Missy). If it can't be
// delivered, the visitor gets a pre-filled email link so no message is lost.
const FORM_ENDPOINT = "https://formsubmit.co/ajax/2c08c91cd492501b8392227b7d49ce26";
const form = document.getElementById("contactForm");
if (form) {
  const status = document.getElementById("formStatus");
  const button = form.querySelector('button[type="submit"]');
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (button.disabled || form.elements._gotcha.value) return;
    const get = (k) => form.elements[k].value.trim();
    const lead = { name: get("name"), phone: get("phone"), email: get("email"), message: get("message") };
    button.disabled = true;
    button.textContent = "Sending";
    status.className = "form-note";
    status.textContent = "";
    try {
      const res = await fetch(FORM_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          ...lead,
          _subject: `New website message from ${lead.name}`,
          _cc: "missywagner@kw.com",
          _replyto: lead.email,
          _template: "table",
          _captcha: "false",
        }),
      });
      const reply = await res.json();
      if (!res.ok || String(reply.success) !== "true") throw new Error(reply.message || res.status);
      form.reset();
      status.classList.add("is-sent");
      status.textContent = "Thank you. Your message was sent to Missy.";
    } catch (err) {
      const body = `Name: ${lead.name}\nPhone: ${lead.phone}\nEmail: ${lead.email}\n\n${lead.message}\n`;
      const link = document.createElement("a");
      link.href = `mailto:missywagner@kw.com?subject=${encodeURIComponent("Message from missywagnerre.com")}&body=${encodeURIComponent(body)}`;
      link.textContent = "Email it to Missy instead";
      status.classList.add("is-error");
      status.replaceChildren("That didn't go through. ", link, ", or call (508) 954-3851.");
    } finally {
      button.disabled = false;
      button.textContent = "Send message";
    }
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
