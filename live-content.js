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

  // Restrict public booking to the website's explicitly configured artist roster.
  function visitingArtist(artist) {
    return /^(crystal|jimmy)\s+smalls$/i.test(String(artist.name || "").trim());
  }

  function localDate(location) {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: location === "kentucky" ? "America/New_York" : "America/Chicago",
      year: "numeric", month: "2-digit", day: "2-digit"
    }).formatToParts(new Date());
    const get = type => parts.find(part => part.type === type).value;
    return get("year") + "-" + get("month") + "-" + get("day");
  }

  function bookingState(artist, location) {
    const guest = visitingArtist(artist);
    const status = artist[location + "Status"];
    const links = [["Tattoo", "TattooUrl"], ["Piercing", "PiercingUrl"]].map(([label, key]) => ({label, url: String(artist[location + key] || "").trim()})).filter(link => safeUrl(link.url));
    const general = String(artist[location + "Url"] || "").trim();
    if (!links.length && safeUrl(general)) links.push({label: "", url: general});
    const start = String(artist.kentuckyStart || "");
    const end = String(artist.kentuckyEnd || "");
    if (location === "alabama" && !guest) return null;
    if (status === "hidden") return null;
    // Existing profiles remain visible in their listed location while links are configured.
    const listed = location === "kentucky"
      ? /radcliff|kentucky|\bky\b/i.test(artist.location || "")
      : /foley|alabama|\bal\b/i.test(artist.location || "");
    if (!status && !listed && !guest) return null;
    const datesValid = /^\d{4}-\d{2}-\d{2}$/.test(start) && /^\d{4}-\d{2}-\d{2}$/.test(end) && start <= end;
    const dated = location === "kentucky" && (guest || start || end);
    const open = status === "open" && links.length > 0 && (!dated || (datesValid && end >= localDate(location)));
    return {
      open,
      links: open ? links : [],
      detail: open ? (dated ? "Guest appointments: " + start + " to " + end : "Request an appointment")
        : status === "open" && !links.length ? "Online booking not configured"
        : !status && !guest ? "Contact the studio for availability"
        : "Books closed"
    };
  }

  function bookingLine(artist, location) {
    const state = bookingState(artist, location);
    if (!state) return null;
    const row = element("div");
    row.style.margin = "16px 0";
    row.append(element("h4", artist.name), element("p", state.detail));
    for (const booking of state.links) {
      const link = element("a", booking.label ? "Book " + booking.label : "Book with " + artist.name, "btn");
      link.href = booking.url;
      link.style.margin = "4px";
      row.append(link);
    }
    return row;
  }

  function renderBooking(artists) {
    for (const location of ["kentucky", "alabama"]) {
      const note = document.querySelector('[data-note="' + location + '"]');
      if (!note) continue;
      const tile = note.closest("article");
      const root = tile.querySelector("[data-artist-bookings]");
      if (!root) continue;
      root.replaceChildren();
      for (const artist of artists) {
        const row = bookingLine(artist, location);
        if (row) root.append(row);
      }
      note.textContent = root.children.length
        ? "Choose your artist below. Appointment dates are confirmed in INKED."
        : "Online artist booking is being configured.";
    }
  }

  function renderArtists(data) {
    const root = document.getElementById("team-list");
    if (!root || !Array.isArray(data.items)) return;
    const items = data.items.filter(item => item && item.name);
    if (!items.length) return;
    root.replaceChildren();
    items.forEach(artist => {
      const card = element("article");
      card.style.marginBottom = "24px";
      card.append(element("h3", artist.name), element("p", artist.specialty), element("p", artist.location), element("p", artist.bio));
      for (const location of ["kentucky", "alabama"]) {
        const state = bookingState(artist, location);
        if (!state) continue;
        const label = location === "kentucky" ? "Radcliff, KY" : "Foley, AL";
        card.append(element("p", label + ": " + state.detail));
        for (const booking of state.links) {
          const book = element("a", "Book " + (booking.label ? booking.label + " — " : "") + label, "btn");
          book.href = booking.url;
          book.style.margin = "4px";
          card.append(book);
        }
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
      artists: renderArtists,
      services: renderServices,
      locations: renderLocations,
      specials: renderSpecials
    };

    const artistRow = rows.find(row => row.id === "artists");
    renderBooking(Array.isArray(artistRow?.data?.items) ? artistRow.data.items.filter(item => item && item.name) : []);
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
