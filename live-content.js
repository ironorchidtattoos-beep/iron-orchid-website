"use strict";

document.addEventListener("DOMContentLoaded", async () => {

  const SUPABASE_URL =
    "https://cnkykmmkkliaxpnahcdi.supabase.co";
  
  const SUPABASE_KEY =
    "sb_publishable_Ab3GT121bGhrqWl__U7wUQ_7HEEu75H";

  function safeUrl(value) {
    try {
      return new URL(value).protocol === "https:";
    } catch {
      return false;
    }
  }

  function element(tag, value, className) {
    const node = document.createElement(tag);

    if (value) node.textContent = value;
    if (className) node.className = className;

    return node;
  }

  function renderGallery(data) {
    const gallery = document.getElementById("gallery");

    if (!gallery || !Array.isArray(data.items)) return;

    gallery.replaceChildren();

    data.items.forEach(item => {
      if (!safeUrl(item.src)) return;

      const figure = element("figure");
      const image = document.createElement("img");

      image.src = item.src;
      image.alt = item.alt || "Iron Orchid artwork";
      image.loading = "lazy";

      image.onerror = () => {
        figure.remove();

        if (!gallery.children.length) {
          gallery.append(
            element("p", "Portfolio photos coming soon.")
          );
        }
      };

      figure.append(image);
      gallery.append(figure);
    });

    if (!gallery.children.length) {
      gallery.append(
        element("p", "Portfolio photos coming soon.")
      );
    }
  }

  function renderBooking(data) {
    ["kentucky", "alabama"].forEach(location => {

      if (!(location in data)) return;

      const note = document.querySelector(
        '[data-note="' + location + '"]'
      );

      if (!note) return;

      const tile = note.closest("article");
      const old = tile.querySelector(".btn");

      if (!old) return;

      const url = data[location];

      if (safeUrl(url)) {
        const link = element(
          "a",
          location === "kentucky"
            ? "Book Kentucky"
            : "Book Alabama",
          "btn"
        );

        link.href = url;
        old.replaceWith(link);

        note.textContent =
          "Request your appointment online.";

      } else if (location === "kentucky") {
        const link = element(
          "a", "Call Radcliff to book", "btn"
        );

        link.href = "tel:+12703904008";
        old.replaceWith(link);

        note.textContent =
          "Online booking link pending.";

      } else {
        const button = element(
          "button",
          "Online booking coming soon",
          "btn"
        );

        button.disabled = true;
        old.replaceWith(button);

        note.textContent =
          "Online booking link pending.";
      }
    });
  }

  function renderArtists(data) {
    const root = document.getElementById("team-list");

    if (!root || !Array.isArray(data.items)) return;

    const items = data.items.filter(item => item.name);

    if (!items.length) return;

    root.replaceChildren();

    items.forEach(artist => {
      const card = element("article");

      card.style.marginBottom = "24px";

      card.append(
        element("h3", artist.name),
        element("p", artist.specialty),
        element("p", artist.location),
        element("p", artist.bio)
      );

      if (typeof artist.bookingUrl === "string" && safeUrl(artist.bookingUrl.trim())) {
        const book = element("a", "Book with " + artist.name, "btn");
        book.href = artist.bookingUrl.trim();
        card.append(book);
      }

      root.append(card);
    });
  }

  function renderServices(data) {
    const section = document.getElementById("services");

    if (!section) return;

    if (data.heading) {
      section.querySelector("h2").textContent =
        data.heading;
    }

    if (data.description) {
      const description = element(
        "p", data.description
      );

      section.querySelector("h2").after(description);
    }

    const grid = section.querySelector(".grid");

    if (!grid || !Array.isArray(data.items)) return;

    const items = data.items.filter(item => item.name);

    if (!items.length) return;

    grid.replaceChildren();

    items.forEach(service => {
      const card = element("article", "", "tile");

      card.append(
        element("h3", service.name),
        element("p", service.description),
        element("p", service.price)
      );

      const book = element("a", "Book now");
      book.href = "#booking";

      card.append(book);
      grid.append(card);
    });
  }

  function renderLocations(data) {
    const section = document.getElementById("visit");

    if (!section || !Array.isArray(data.items)) return;

    const items = data.items.filter(item =>
      item.name &&
      (item.address || item.phone || item.hours)
    );

    if (!items.length) return;

    const root = element("div");

    items.forEach(location => {
      const card = element("article", "", "contact");

      card.style.marginBottom = "16px";

      card.append(
        element("h3", location.name),
        element("p", location.address),
        element("p", location.phone),
        element("p", location.hours)
      );

      root.append(card);
    });

    // Preserve the existing studio contact information.
    section.append(root);
  }

  function renderSpecials(data) {
    if (!Array.isArray(data.items)) return;

    const items = data.items.filter(item => {
      if (!item.title) return false;
      if (!item.expiration) return true;

      const expiry = new Date(
        item.expiration + "T23:59:59"
      );

      return !isNaN(expiry.getTime()) &&
        expiry >= new Date();
    });

    if (!items.length) return;

    const section = element(
      "section", "", "wrap section"
    );

    section.id = "specials";

    section.append(
      element("p", "Limited-time offers", "eyebrow"),
      element("h2", "Current Specials")
    );

    const grid = element("div", "", "grid");

    items.forEach(special => {
      const card = element("article", "", "tile");

      card.append(
        element("h3", special.title),
        element("p", special.description),
        element("p", special.price)
      );

      if (special.expiration) {
        card.append(
          element(
            "p",
            "Valid through " + special.expiration
          )
        );
      }

      const book = element("a", "Contact us to book");
      book.href = "#booking";

      card.append(book);
      grid.append(card);
    });

    section.append(grid);

    const booking = document.getElementById("booking");

    if (booking) booking.after(section);
  }

  try {
    const response = await fetch(
      SUPABASE_URL +
      "/rest/v1/website_content" +
      "?select=id,data&published=eq.true",
      {
        headers: {
          apikey: SUPABASE_KEY
        },
        cache: "no-store"
      }
    );

    if (!response.ok) {
      throw new Error("Unable to load published content.");
    }

    const rows = await response.json();

    const renderers = {
      gallery: renderGallery,
      booking: renderBooking,
      artists: renderArtists,
      services: renderServices,
      locations: renderLocations,
      specials: renderSpecials
    };

    rows.forEach(row => {
      const render = renderers[row.id];

      if (render && row.data) {
        try {
          render(row.data);
        } catch (error) {
          console.warn("Content section:", row.id, error);
        }
      }
    });

  } catch (error) {
    console.warn(
      "Using existing website content.",
      error
    );
  }
});
