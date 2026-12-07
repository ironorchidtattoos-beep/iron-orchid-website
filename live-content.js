"use strict";

document.addEventListener("DOMContentLoaded", async () => {

  const SUPABASE_URL =
    "https://cnkykmmkkliaxpnahcdi.supabase.co";
  
  const SUPABASE_KEY =
    "sb_publishable_Ab3GT121bGhrqWl__U7wUQ_7HEEu75H";

  const pageLocation = document.body.dataset.siteLocation || "";
  function scopedItems(items) {
    return (Array.isArray(items) ? items : []).filter(item => item && (!pageLocation || item.siteLocation === pageLocation || item.siteLocation === "both"));
  }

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

  let analyticsId="", analyticsActive=false;
  const consentKey="iron-orchid-analytics-consent-v1";
  function track(event,params={}){
    if(!analyticsActive)return;
    try{window.gtag("event",event,{studio_location:pageLocation||"gateway",...params});}catch(error){}
  }
  function startAnalytics(){
    if(analyticsActive||!analyticsId)return;
    analyticsActive=true;
    window["ga-disable-"+analyticsId]=false;
    window.dataLayer=window.dataLayer||[];
    window.gtag=function(){window.dataLayer.push(arguments);};
    window.gtag("consent","default",{analytics_storage:"granted",ad_storage:"denied",ad_user_data:"denied",ad_personalization:"denied"});
    window.gtag("js",new Date());
    window.gtag("config",analyticsId,{send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,page_location:location.origin+location.pathname,page_referrer:document.referrer?document.referrer.split("?")[0].split("#")[0]:""});
    const script=document.createElement("script");script.async=true;script.src="https://www.googletagmanager.com/gtag/js?id="+encodeURIComponent(analyticsId);document.head.append(script);
    const query=new URLSearchParams(location.search);
    const campaigns={};
    for(const [key,param] of [["utm_source","campaign_source"],["utm_medium","campaign_medium"],["utm_campaign","campaign_name"]]){
      const v=query.get(key);if(v&&/^[a-zA-Z0-9_-]{1,80}$/.test(v))campaigns[param]=v;
    }
    track("page_view",{page_location:location.origin+location.pathname,page_title:document.title,...campaigns});
  }
  function configureAnalytics(settings){
    const id=String(settings?.measurementId||"");
    if(settings?.enabled!=="on"||!/^G-[A-Z0-9]{4,20}$/.test(id))return;
    analyticsId=id;
    let consent="";try{consent=localStorage.getItem(consentKey)||"";}catch(error){}
    const panel=element("div","","analytics-consent");
    panel.setAttribute("role","region");panel.setAttribute("aria-label","Analytics preferences");
    const preferences=element("button","Analytics preferences","analytics-preferences");preferences.type="button";
    const message=element("p","Allow optional Google Analytics to help us understand website visits and booking interest? Declining does not affect booking.");
    const policy=element("a","Privacy information");policy.href="privacy.html";
    const accept=element("button","Accept analytics","btn"), decline=element("button","Decline","btn outline");
    accept.type=decline.type="button";
    panel.append(message,policy,accept,decline);
    function choose(value){
      try{localStorage.setItem(consentKey,value);}catch(error){}
      panel.hidden=true;
      if(value==="yes"){startAnalytics();}
      else if(analyticsActive){window["ga-disable-"+analyticsId]=true;analyticsActive=false;location.reload();}
    }
    accept.onclick=()=>choose("yes");decline.onclick=()=>choose("no");
    preferences.onclick=()=>{panel.hidden=false;};
    document.body.append(preferences,panel);
    panel.hidden=consent==="yes"||consent==="no";
    if(consent==="yes")startAnalytics();
    document.addEventListener("click",event=>{
      const a=event.target.closest("a[href]");if(!a)return;
      const href=a.getAttribute("href")||"";
      const target=/^(?:\.\/)?(radcliff|foley)\.html(?:#.*)?$/.exec(href);
      if(target)track("location_select",{studio_location:target[1]==="radcliff"?"kentucky":"alabama"});
    });
  }

  function combinedGallery(data, artists, location) {
    const studio=(Array.isArray(data?.items)?data.items:[]).filter(photo=>photo && safeUrl(photo.src) && (photo.siteLocation===location || photo.siteLocation==="both"));
    const individual=(Array.isArray(artists)?artists:[]).filter(artist=>artist && artist.name && bookingState(artist,location)).flatMap(artist=>artistArtwork(artist,location).map(photo=>({...photo,artistName:artist.name})));
    const seen=new Set();
    return [...individual,...studio].filter(photo=>{if(seen.has(photo.src))return false;seen.add(photo.src);return true;});
  }

  // Shuffle a copy after location filtering and deduplication.
  function shuffledGallery(photos, random = Math.random) {
    const result = photos.slice();
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  function artworkDescription(photo,artistName,loc) {
    const description=String(photo.alt||"").trim();
    const styles={"glitter":"Glitter","embroidery":"Embroidery-style","realism":"Realism","fine-line":"Fine-line","watercolor":"Watercolor","traditional":"Traditional","neo-traditional":"Neo-traditional","floral":"Floral","ornamental":"Ornamental","cover-up":"Cover-up","portrait":"Portrait","illustrative":"Illustrative","black-and-gray":"Black-and-gray","color":"Color"};
    const style=photo.service==="tattoo"?styles[photo.style]:"";
    const subject=description || [style,photo.service==="tattoo"?"tattoo":photo.service==="piercing"?"piercing":"artwork"].filter(Boolean).join(" ");
    return [subject,artistName?"by "+artistName:"",loc==="kentucky"?"Radcliff, Kentucky":loc==="alabama"?"Foley, Alabama":""].filter(Boolean).join(" · ");
  }
  function artworkImage(photo,artistName,loc) {
    const image=element("img");
    image.alt=artworkDescription(photo,artistName,loc);
    image.loading="lazy";image.decoding="async";
    image.width=400;image.height=400;
    image.src=photo.src;
    return image;
  }

  function renderGallery(data, artists) {
    const gallery=document.getElementById("gallery");
    if(!gallery||!pageLocation)return;
    gallery.replaceChildren();
    const photos=shuffledGallery(combinedGallery(data,artists,pageLocation));
    function empty(){
      if(!gallery.children.length)gallery.append(element("p","Portfolio photos coming soon."));
    }
    for(const photo of photos){
      const figure=element("figure","","combined-artwork");
      const link=element("a");link.href=photo.src;link.target="_blank";link.rel="noopener noreferrer";
      const image=artworkImage(photo,photo.artistName,pageLocation);
      image.onerror=()=>{figure.remove();empty();};
      link.setAttribute("aria-label","View full-size "+image.alt);
      link.append(image);figure.append(link);
      figure.append(element("figcaption",artworkDescription(photo,photo.artistName,pageLocation)));
      gallery.append(figure);
    }
    empty();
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
    const foleyApprentice = /^dyllon(?:\s*[-–—]\s*apprentice)?$/i.test(String(artist.name || "").trim());
    if (location === "alabama" && !guest && !foleyApprentice) return null;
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

  const placeNames = {kentucky:"Radcliff, Kentucky",alabama:"Foley, Alabama"};
  const studioNames = {kentucky:"Iron Orchid Tattoo & Piercing",alabama:"Iron Orchid artists at Studio 251"};
  let selectedLocation = pageLocation, selectedService = "", selectedArtist = null;
  let bookingArtists = [];
  function choices(artists, location, service) {
    return artists.flatMap(artist => {
      const state = bookingState(artist, location);
      if (!state || !state.open) return [];
      return state.links.filter(link => link.label === service).map(link => ({artist, link, detail:state.detail}));
    });
  }
  function action(label, fn) {
    const button = element("button", label, "btn");
    button.type = "button";
    button.style.margin = "6px";
    button.addEventListener("click", fn);
    return button;
  }
  function renderBooking(artists) {
    bookingArtists = artists;
    const root = document.getElementById("booking-flow");
    if (!root) return;
    root.replaceChildren();
    const step = !selectedLocation ? 1 : !selectedService ? 2 : !selectedArtist ? 3 : 4;
    root.append(element("p", "Step " + step + " of 4 · Location → Service → Artist → Confirm", "eyebrow"));
    if (!selectedLocation) {
      root.append(element("h3","Where would you like to book?"));
      for (const location of ["kentucky","alabama"]) {
        const card = element("article","","tile");
        card.append(element("h3",placeNames[location]),element("p",studioNames[location]));
        card.append(action("Choose " + placeNames[location], () => {selectedLocation=location;track("location_select",{studio_location:location});selectedService="";selectedArtist=null;renderBooking(bookingArtists);}));
        root.append(card);
      }
      return;
    }
    root.append(element("h3",placeNames[selectedLocation]),element("p",studioNames[selectedLocation]));
    if(pageLocation) {
      const change=element("a","Switch location","btn outline");change.href=pageLocation==="kentucky"?"foley.html#booking":"radcliff.html#booking";root.append(change);
    } else root.append(action("Change location",()=>{selectedLocation="";selectedService="";selectedArtist=null;renderBooking(bookingArtists);}));
    if (!selectedService) {
      root.append(element("h3","What are you booking?"));
      for(const service of ["Tattoo","Piercing"]) root.append(action(service,()=>{selectedService=service;track("service_select",{studio_location:selectedLocation,service_type:service.toLowerCase()});selectedArtist=null;renderBooking(bookingArtists);}));
      return;
    }
    root.append(element("p",selectedService + " appointment"));
    root.append(action("Change service",()=>{selectedService="";selectedArtist=null;renderBooking(bookingArtists);}));
    if (!selectedArtist) {
      root.append(element("h3","Choose your artist"));
      const list = choices(artists,selectedLocation,selectedService);
      if(!list.length) root.append(element("p","No online " + selectedService.toLowerCase() + " booking links are currently available for this location."));
      for(const choice of list) {
        const card=element("article","","tile");
        if(safeUrl(choice.artist.photoUrl)){const image=element("img","","booking-portrait");image.src=choice.artist.photoUrl;image.alt=choice.artist.name+" profile photo";image.loading="lazy";image.onerror=()=>image.remove();card.append(image);}
        card.append(element("h3",choice.artist.name),element("p",choice.artist.specialty),element("p",choice.detail));
        card.append(action("Choose " + choice.artist.name,()=>{selectedArtist=choice;track("artist_select",{studio_location:selectedLocation,service_type:selectedService.toLowerCase(),artist_name:choice.artist.name});renderBooking(bookingArtists);}));
        root.append(card);
      }
      if(selectedLocation==="kentucky"){
        const call=element("a","Call Radcliff for availability","btn");call.href="tel:+12703904008";root.append(call);
        for(const artist of artists.filter(visitingArtist)){
          const state=bookingState(artist,"kentucky");
          if(state && !state.open) root.append(element("p",artist.name + " — Kentucky guest books closed."));
        }
      }
      return;
    }
    const current=choices(artists,selectedLocation,selectedService).find(choice=>choice.artist===selectedArtist.artist && choice.link.url===selectedArtist.link.url);
    if(!current){selectedArtist=null;renderBooking(artists);return;}
    root.append(action("Change artist",()=>{selectedArtist=null;renderBooking(bookingArtists);}));
    const summary=element("article","","tile");
    summary.append(element("h3","Confirm your appointment location"),element("h2",placeNames[selectedLocation]),element("p",studioNames[selectedLocation]),element("p",selectedService + " with " + current.artist.name),element("p",current.detail),element("p","You are continuing to INKED to request an appointment at the location shown above. Verify the studio and service before submitting."));
    const link=element("a","Continue to " + placeNames[selectedLocation] + " booking","btn");
    link.href=current.link.url;
    link.addEventListener("click",event=>{if(!choices(bookingArtists,selectedLocation,selectedService).some(c=>c.artist===current.artist && c.link.url===current.link.url)){event.preventDefault();selectedArtist=null;renderBooking(bookingArtists);return;}track("booking_click",{studio_location:selectedLocation,service_type:selectedService.toLowerCase(),artist_name:current.artist.name});});
    summary.append(link);root.append(summary);
  }

  function artistArtwork(artist, location, service="all") {
    return (Array.isArray(artist.portfolio)?artist.portfolio:[]).filter(photo=>photo && safeUrl(photo.src) &&
      (photo.siteLocation===location || photo.siteLocation==="both") &&
      ["tattoo","piercing"].includes(photo.service) && (service==="all" || photo.service===service));
  }

  function renderArtistArtwork(card, artist, location) {
    if(!location)return;
    const photos=artistArtwork(artist,location);
    if(!photos.length)return;
    const panel=element("details","","artist-portfolio");
    const summary=element("summary","View portfolio ("+photos.length+")");
    panel.append(summary);
    const controls=element("div","","artist-portfolio-filters");
    const grid=element("div","","artist-portfolio-grid");
    const caption=element("p","","artist-portfolio-count");
    caption.setAttribute("aria-live","polite");
    let active="all";
    function draw(){
      grid.replaceChildren();
      const visible=artistArtwork(artist,location,active);
      caption.textContent=visible.length+" artwork photo"+(visible.length===1?"":"s");
      for(const button of controls.children)button.setAttribute("aria-pressed",String(button.dataset.category===active));
      visible.forEach(photo=>{
        const figure=element("figure");
        const a=element("a");a.href=photo.src;a.target="_blank";a.rel="noopener noreferrer";
        a.setAttribute("aria-label","Open full-size "+photo.service+" artwork by "+artist.name);
        const image=artworkImage(photo,artist.name,location);
        image.onerror=()=>figure.remove();
        a.append(image);figure.append(a);
        figure.append(element("figcaption",artworkDescription(photo,artist.name,location)));
        grid.append(figure);
      });
    }
    for(const [key,label] of [["all","All work"],["tattoo","Tattoos"],["piercing","Piercings"]]){
      if(key!=="all"&&!photos.some(photo=>photo.service===key))continue;
      const button=element("button",label);button.type="button";button.dataset.category=key;
      button.onclick=()=>{active=key;draw();};controls.append(button);
    }
    panel.append(controls,caption,grid);
    panel.addEventListener("toggle",()=>{if(panel.open){track("portfolio_open",{studio_location:location,artist_name:artist.name});if(!grid.children.length)draw();}});
    card.append(panel);
    // On individual profiles, include artwork in rendered HTML without requiring a click.
    if(document.getElementById("individual-profile")) { draw(); }
  }


  function artistSlug(name) {
    return String(name||"").trim().toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f’']/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
  }
  const namedProfiles = new Set(["crystal-smalls","jimmy-smalls","emily-payton","sean-omalley","zach-lindz","ann-lindz","dyllon-apprentice"]);
  function profileHref(artist) {
    const slug=artistSlug(artist.name);
    return namedProfiles.has(slug) ? slug+".html" : "artist.html?name="+encodeURIComponent(slug);
  }
  function renderIndividual(artists) {
    const root=document.getElementById("individual-profile");
    if(!root)return;
    const slug=document.body.dataset.artistProfile || new URLSearchParams(location.search).get("name");
    const matches=artists.filter(a=>artistSlug(a.name)===slug);
    const artist=matches.length===1?matches[0]:null;
    const states=artist?["kentucky","alabama"].map(loc=>[loc,bookingState(artist,loc)]).filter(x=>x[1]):[];
    root.replaceChildren();
    if(!artist||!states.length){document.querySelector(".pagehero")?.setAttribute("hidden","");const meta=document.createElement("meta");meta.name="robots";meta.content="noindex,follow";document.head.append(meta);root.append(element("p","This artist profile is currently unavailable."));return;}
    if(!document.body.dataset.artistProfile){document.querySelector(".pagehero h1").textContent=artist.name;document.title=artist.name+" | Iron Orchid";}
    if(safeUrl(artist.photoUrl)){const img=element("img","","artist-portrait");img.src=artist.photoUrl;img.alt=artist.name+" profile photo";img.onerror=()=>img.remove();root.append(img);}
    root.append(element("h2",artist.name),element("p",artist.specialty,"artist-label"),element("p",artist.bio,"artist-bio"));
    for(const [loc,state] of states){
      const card=element("article","","tile");card.append(element("h3",placeNames[loc]),element("p",studioNames[loc]),element("p",state.detail));
      for(const choice of state.links){
        const service=choice.label;
        const a=element("a", "Request "+(service?service.toLowerCase()+" ":"")+"appointment in "+placeNames[loc],"btn");
        a.href=choice.url;
        a.addEventListener("click",event=>{const fresh=bookingState(artist,loc);if(!fresh?.links.some(l=>l.url===choice.url&&l.label===service)){event.preventDefault();renderIndividual(artists);return;}if(!confirm("Continue to INKED for "+artist.name+" at "+studioNames[loc]+" in "+placeNames[loc]+"?")){event.preventDefault();return;}track("booking_click",{studio_location:loc,service_type:service.toLowerCase(),artist_name:artist.name});});
        card.append(a);
      }
      renderArtistArtwork(card,artist,loc);
      const view=element("a","View studio information");view.href=loc==="kentucky"?"radcliff.html":"foley.html";card.append(view);root.append(card);
    }
  }

  function renderArtists(data) {
    const root = document.getElementById("team-list");
    if (!root || !Array.isArray(data.items)) return;
    const items = data.items.filter(item => item && item.name && (!pageLocation || bookingState(item,pageLocation)));
    if (!items.length && !pageLocation) return;
    root.replaceChildren();
    if (!items.length) root.append(element("p","Artist profiles coming soon."));
    items.forEach(artist => {
      const card = element("article","","artist-card");
      const placeholder = () => {
        const mark = element("div",String(artist.name || "").trim().split(/\s+/).slice(0,2).map(part=>part[0]).join("").toUpperCase(),"artist-portrait-placeholder");
        mark.setAttribute("aria-hidden","true");
        return mark;
      };
      if (safeUrl(artist.photoUrl)) {
        const image=element("img","","artist-portrait");image.src=artist.photoUrl;image.alt=artist.name+" profile photo";image.loading="lazy";image.decoding="async";image.onerror=()=>image.replaceWith(placeholder());card.append(image);
      } else card.append(placeholder());
      card.append(element("p",artist.specialty || "Artist","artist-label"),element("h3",artist.name),element("p",artist.bio,"artist-bio"));
      for (const location of pageLocation ? [pageLocation] : ["kentucky","alabama"]) {
        const state = bookingState(artist, location);
        if (!state) continue;
        card.append(element("p",placeNames[location] + ": " + state.detail,"artist-availability"));
      }
      const link=element("a",pageLocation?"Explore booking":"Choose location & service","btn");
      link.href="#booking";
      link.addEventListener("click",()=>{selectedLocation=pageLocation;selectedService="";selectedArtist=null;renderBooking(bookingArtists);});
      renderArtistArtwork(card,artist,pageLocation);
      const profile=element("a","View full artist profile","btn outline");profile.href=profileHref(artist);card.append(profile,link);root.append(card);
    });
  }

  function renderServices(data) {
    const section = document.getElementById("services");

    if (!section) return;

    if (!pageLocation && data.heading) {
      section.querySelector("h2").textContent =
        data.heading;
    }

    if (!pageLocation && data.description) {
      const description = element(
        "p", data.description
      );

      section.querySelector("h2").after(description);
    }

    const grid = section.querySelector(".grid");

    if (!grid || !Array.isArray(data.items)) return;

    const items = scopedItems(data.items).filter(item => item.name);

    if (!items.length && !pageLocation) return;

    grid.replaceChildren();
    if (!items.length) {
      for (const [name,description] of [["Custom tattoos","Ask your artist for a personalized quote."],["Body piercing","Ask your piercer about placements, jewelry and pricing."]]) {
        const card=element("article","","tile");card.append(element("h3",name),element("p",description));const link=element("a","Explore booking");link.href="#booking";card.append(link);grid.append(card);
      }
    }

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

    const items = scopedItems(data.items).filter(item =>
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
    if (pageLocation) {
      const contact = section.querySelector("[data-location-contact]");
      if (contact) contact.replaceChildren(root); else section.append(root);
    } else section.append(root);
  }

  function googleReviewUrl(value) {
    if(!safeUrl(value))return false;
    const u=new URL(value);
    return !u.username&&!u.password&&((["google.com","www.google.com","maps.google.com"].includes(u.hostname)&&(u.pathname.startsWith("/maps")||u.hostname==="maps.google.com"))||u.hostname==="maps.app.goo.gl"||u.hostname==="g.page"||(u.hostname==="search.google.com"&&u.pathname.startsWith("/local/writereview")));
  }
  function renderReviews(data) {
    if(!["kentucky","alabama"].includes(pageLocation))return;
    const v=data[pageLocation]||{};
    const items=(Array.isArray(data.items)?data.items:[]).filter(t=>t&&t.siteLocation===pageLocation&&t.name&&t.quote);
    const listing=googleReviewUrl(v.listingUrl),write=googleReviewUrl(v.writeUrl);
    if(!listing&&!write&&!items.length)return;
    const section=element("section","","wrap section review-section");
    section.id="reviews";
    const title=pageLocation==="kentucky"?"Iron Orchid Tattoo & Piercing":"Iron Orchid — Foley, Alabama";
    section.append(element("p","Client experiences","eyebrow"),element("h2","What clients are saying."));
    if(listing||write){
      const card=element("article","","tile review-summary");
      card.append(element("h3",title),element("p","Google reviews"));
      if(pageLocation==="alabama")card.append(element("p","Reviews for the Iron Orchid Google Business Profile in Foley, Alabama."));
      const rating=Number(v.rating),count=Number(v.count);
      if(listing&&rating>=1&&rating<=5&&Number.isInteger(count)&&count>0&&/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(v.checkedDate||"")){
        card.append(element("p",rating.toFixed(1)+" / 5 ★","review-rating"),element("p",count.toLocaleString()+" Google reviews · Verified "+v.checkedDate+" (not live)"));
      }
      const actions=element("div","","actions");
      for(const [ok,url,label] of [[listing,v.listingUrl,"Read Google reviews"],[write,v.writeUrl,"Leave a Google review"]]){
        if(!ok)continue;
        const a=element("a",label,"btn outline");a.href=url;a.target="_blank";a.rel="noopener noreferrer";actions.append(a);
      }
      card.append(actions);section.append(card);
    }
    if(items.length){
      section.append(element("h3","Customer testimonials","review-testimonial-heading"));
      const grid=element("div","","grid");
      for(const t of items){
        const card=element("figure","","tile review-quote");
        card.append(element("blockquote",t.quote),element("figcaption",t.name));grid.append(card);
      }
      section.append(grid);
    }
    const visit=document.getElementById("visit");
    if(visit)visit.before(section);
  }

  // Compare calendar dates in the studio's time zone, not the visitor's.
  function specialActive(item, loc, now = new Date()) {
    if (!item || !String(item.title || "").trim() || ![loc, "both"].includes(item.siteLocation)) return false;
    if (!item.expiration) return true;
    const date = String(item.expiration);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
    const parsed = new Date(date + "T00:00:00Z");
    if (isNaN(parsed.getTime()) || parsed.toISOString().slice(0,10) !== date) return false;
    const parts = new Intl.DateTimeFormat("en-US", {timeZone:loc==="kentucky"?"America/New_York":"America/Chicago",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(now);
    const today = ["year","month","day"].map(k=>parts.find(p=>p.type===k).value).join("-");
    return date >= today;
  }

  function renderSpecials(data) {
    const items = Array.isArray(data?.items) ? data.items : [];
    const locations = ["kentucky","alabama"];
    function draw(root, loc) {
      root.replaceChildren();
      const active = items.filter(item=>specialActive(item,loc));
      if (!active.length) {
        root.append(element("p","No current promotions are listed for this location. Check back for future specials or contact your artist about upcoming events."));
        return;
      }
      const grid = element("div","","grid");
      for (const special of active) {
        const card = element("article","","tile");
        card.append(element("h3",special.title),element("p",special.description),element("p",special.price));
        if(special.expiration) card.append(element("p","Valid through "+special.expiration,"eyebrow"));
        const link=element("a","Ask about this offer","btn outline");
        link.href=(loc==="kentucky"?"radcliff.html":"foley.html")+"#booking";
        card.append(link);
        grid.append(card);
      }
      root.append(grid);
    }
    const refresh = [];
    for (const loc of locations) {
      const root=document.getElementById("offers-"+loc);
      if(root)refresh.push(()=>draw(root,loc));
    }
    if (!refresh.length && locations.includes(pageLocation)) {
      const booking=document.getElementById("booking");
      if(booking){
        const section=element("section","","wrap section");
        section.id="specials";
        section.append(element("p","Limited-time offers","eyebrow"),element("h2","Current specials"));
        const root=element("div");
        section.append(root);
        const link=element("a","View all specials and events");
        link.href="specials.html#"+pageLocation;
        section.append(link);
        booking.after(section);
        refresh.push(()=>{
          section.hidden=!items.some(item=>specialActive(item,pageLocation));
          draw(root,pageLocation);
        });
      }
    }
    if(refresh.length){
      const update=()=>refresh.forEach(fn=>fn());
      update();
      window.setInterval(update,60000);
      document.addEventListener("visibilitychange",()=>{if(!document.hidden)update();});
    }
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
    try{configureAnalytics(rows.find(row=>row.id==="analytics")?.data);}catch(error){console.warn("Analytics unavailable.");}

    const renderers = {
      artists: renderArtists,
      services: renderServices,
      locations: renderLocations,
      reviews: renderReviews
    };

    try { renderSpecials(rows.find(row=>row.id==="specials")?.data); } catch(error) { console.warn("Content section: specials",error); }
    const artistRow = rows.find(row => row.id === "artists");
    const artists=Array.isArray(artistRow?.data?.items)?artistRow.data.items.filter(item=>item&&item.name):[];
    renderBooking(artists);
    renderIndividual(artists);
    const galleryRow=rows.find(row=>row.id==="gallery");
    try { renderGallery(galleryRow?.data,artists); } catch(error) { console.warn("Content section: gallery",error); }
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
