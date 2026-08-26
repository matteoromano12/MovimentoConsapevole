/* Movimento Consapevole — interazioni lato client
   Base statica: il carrello vive in localStorage, il form contatti chiama
   /api/contact (endpoint che verrà servito dal Cloudflare Worker). */

(function () {
  "use strict";

  /* ---------- Nav mobile ---------- */
  function initNav() {
    var toggle = document.querySelector(".nav-toggle");
    var nav = document.querySelector(".nav");
    if (!toggle || !nav) return;

    toggle.addEventListener("click", function () {
      var isOpen = nav.classList.toggle("is-open");
      document.body.classList.toggle("nav-open", isOpen);
      toggle.setAttribute("aria-expanded", String(isOpen));
    });

    nav.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        nav.classList.remove("is-open");
        document.body.classList.remove("nav-open");
        toggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  /* ---------- Linea di movimento (elemento firma) ---------- */
  function initMotionLines() {
    var lines = document.querySelectorAll(".motion-line[data-animate]");
    if (!lines.length) return;

    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      lines.forEach(function (el) { el.classList.add("is-drawn"); });
      return;
    }

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-drawn");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.4 }
    );
    lines.forEach(function (el) { observer.observe(el); });
  }

  /* ---------- Filtri (blog / shop) ---------- */
  function initFilters() {
    document.querySelectorAll("[data-filter-group]").forEach(function (group) {
      var buttons = group.querySelectorAll(".filter-btn");
      var targetSelector = group.getAttribute("data-filter-group");
      var items = document.querySelectorAll(targetSelector);
      var searchInput = group.id
        ? document.querySelector('[data-search-for="' + group.id + '"]')
        : null;
      var emptyState = group.id
        ? document.querySelector('[data-empty-for="' + group.id + '"]')
        : null;

      function apply() {
        var activeBtn = group.querySelector(".filter-btn.is-active");
        var category = activeBtn ? activeBtn.getAttribute("data-category") : "tutti";
        var query = searchInput ? searchInput.value.trim().toLowerCase() : "";
        var visibleCount = 0;

        items.forEach(function (item) {
          var matchesCategory = category === "tutti" || item.getAttribute("data-category") === category;
          var matchesQuery = !query || item.textContent.toLowerCase().indexOf(query) !== -1;
          var visible = matchesCategory && matchesQuery;
          item.style.display = visible ? "" : "none";
          if (visible) visibleCount++;
        });

        if (emptyState) emptyState.hidden = visibleCount > 0;
      }

      buttons.forEach(function (btn) {
        btn.addEventListener("click", function () {
          buttons.forEach(function (b) { b.classList.remove("is-active"); });
          btn.classList.add("is-active");
          apply();
        });
      });

      if (searchInput) {
        searchInput.addEventListener("input", apply);
      }
    });
  }

  /* ---------- Carrello ---------- */
  var CART_KEY = "mc_cart";

  function getCart() {
    try {
      return JSON.parse(localStorage.getItem(CART_KEY)) || [];
    } catch (e) {
      return [];
    }
  }

  function saveCart(cart) {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
    renderCartCount();
  }

  function addToCart(id, name, price, qty, physical) {
    var cart = getCart();
    var existing = cart.find(function (item) { return item.id === id; });
    if (existing) {
      existing.qty += qty;
    } else {
      cart.push({ id: id, name: name, price: price, qty: qty, physical: !!physical });
    }
    saveCart(cart);
  }

  function removeFromCart(id) {
    saveCart(getCart().filter(function (item) { return item.id !== id; }));
  }

  function updateQty(id, qty) {
    var cart = getCart();
    var item = cart.find(function (i) { return i.id === id; });
    if (!item) return;
    item.qty = Math.max(1, qty);
    saveCart(cart);
  }

  function cartCount() {
    return getCart().reduce(function (sum, item) { return sum + item.qty; }, 0);
  }

  function cartTotal() {
    return getCart().reduce(function (sum, item) { return sum + item.qty * item.price; }, 0);
  }

  function formatPrice(value) {
    return "€ " + value.toFixed(2).replace(".", ",");
  }

  function renderCartCount() {
    document.querySelectorAll(".cart-count").forEach(function (el) {
      el.textContent = cartCount();
    });
  }

  function initAddToCartButtons() {
    document.querySelectorAll("[data-add-to-cart]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-id");
        var name = btn.getAttribute("data-name");
        var price = parseFloat(btn.getAttribute("data-price"));
        var physical = btn.getAttribute("data-physical") === "true";
        var qtyInput = document.getElementById("product-qty");
        var qty = qtyInput ? parseInt(qtyInput.value, 10) || 1 : 1;

        addToCart(id, name, price, qty, physical);

        var original = btn.textContent;
        btn.textContent = "Aggiunto";
        btn.disabled = true;
        setTimeout(function () {
          btn.textContent = original;
          btn.disabled = false;
        }, 1400);
      });
    });
  }

  function initQtyControl() {
    var control = document.querySelector(".qty-control");
    if (!control) return;
    var input = control.querySelector("input");
    control.querySelector("[data-qty-minus]").addEventListener("click", function () {
      input.value = Math.max(1, parseInt(input.value, 10) - 1);
    });
    control.querySelector("[data-qty-plus]").addEventListener("click", function () {
      input.value = parseInt(input.value, 10) + 1;
    });
  }

  var TRASH_ICON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" ' +
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M4 7h16"/>' +
    '<path d="M9 7V4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5V7"/>' +
    '<path d="M6 7l.9 12.1A2 2 0 0 0 8.9 21h6.2a2 2 0 0 0 2-1.9L18 7"/>' +
    "</svg>";

  function renderCartPage() {
    var root = document.getElementById("cart-page-root");
    if (!root) return;

    var cart = getCart();
    var emptyEl = document.getElementById("cart-empty");
    var tableWrap = document.getElementById("cart-table-wrap");

    if (!cart.length) {
      if (emptyEl) emptyEl.style.display = "";
      if (tableWrap) tableWrap.style.display = "none";
      return;
    }

    if (emptyEl) emptyEl.style.display = "none";
    if (tableWrap) tableWrap.style.display = "";

    var body = document.getElementById("cart-body");
    body.innerHTML = "";

    cart.forEach(function (item) {
      var row = document.createElement("tr");
      var qtyCell = item.physical
        ? '<div class="qty-control">' +
          '<button type="button" data-dec="' + item.id + '" aria-label="Diminuisci quantità">−</button>' +
          '<input type="text" readonly value="' + item.qty + '" aria-label="Quantità">' +
          '<button type="button" data-inc="' + item.id + '" aria-label="Aumenta quantità">+</button>' +
          "</div>"
        : '<span class="qty-static">' + item.qty + "</span>";

      row.innerHTML =
        '<td><div class="cart-item-info"><div class="cart-item-thumb" aria-hidden="true"></div>' +
        '<div><div class="cart-item-name">' + item.name + "</div>" +
        '<button type="button" class="cart-item-remove" data-remove="' + item.id + '" aria-label="Rimuovi dal carrello">' +
        TRASH_ICON +
        "</button>" +
        "</div></div></td>" +
        "<td>" + qtyCell + "</td>" +
        "<td>" + formatPrice(item.price) + "</td>" +
        "<td>" + formatPrice(item.price * item.qty) + "</td>";
      body.appendChild(row);
    });

    document.getElementById("cart-subtotal").textContent = formatPrice(cartTotal());
    document.getElementById("cart-total").textContent = formatPrice(cartTotal());
  }

  function initCartPage() {
    var body = document.getElementById("cart-body");
    if (!body) return;

    body.addEventListener("click", function (e) {
      var removeBtn = e.target.closest("[data-remove]");
      if (removeBtn) {
        removeFromCart(removeBtn.getAttribute("data-remove"));
        renderCartPage();
        return;
      }

      var decBtn = e.target.closest("[data-dec]");
      if (decBtn) {
        var decId = decBtn.getAttribute("data-dec");
        var decItem = getCart().find(function (i) { return i.id === decId; });
        if (decItem) updateQty(decId, decItem.qty - 1);
        renderCartPage();
        return;
      }

      var incBtn = e.target.closest("[data-inc]");
      if (incBtn) {
        var incId = incBtn.getAttribute("data-inc");
        var incItem = getCart().find(function (i) { return i.id === incId; });
        if (incItem) updateQty(incId, incItem.qty + 1);
        renderCartPage();
      }
    });

    renderCartPage();
  }

  /* ---------- Form contatti ---------- */
  function initContactForm() {
    var form = document.getElementById("contact-form");
    if (!form) return;
    var status = document.getElementById("form-status");

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      status.textContent = "Invio in corso…";
      status.dataset.state = "";

      fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
      })
        .then(function (res) {
          if (!res.ok) throw new Error("bad response");
          status.textContent = "Messaggio inviato. Ti risponderò al più presto.";
          status.dataset.state = "ok";
          form.reset();
        })
        .catch(function () {
          status.textContent =
            "Il servizio di invio non è ancora attivo su questa versione statica del sito: scrivimi nel frattempo a hello@movimentoconsapevole.it";
          status.dataset.state = "error";
        });
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    initNav();
    initMotionLines();
    initFilters();
    initAddToCartButtons();
    initQtyControl();
    renderCartCount();
    initCartPage();
    initContactForm();
  });
})();
