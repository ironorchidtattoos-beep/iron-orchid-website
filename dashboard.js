"use strict";

const $ = id => document.getElementById(id);

let db;
let content = {};
let dirty = new Set();

function status(message, error = false) {
  $("status").textContent = message;
  $("status").className = error ? "error" : "success";
}

function validUrl(value) {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

async function verifyOwner() {
  const { data, error } = await db.auth.getUser();

  if (error || !data.user) {
    location.replace("admin.html");
    return false;
  }

  const result = await db
    .from("website_owners")
    .select("user_id")
    .eq("user_id", data.user.id)
    .maybeSingle();

  if (result.error || !result.data) {
    $("loading").textContent =
      "Owner access required. Return to admin.html.";
    return false;
  }

  $("owner-email").textContent = data.user.email;
  return true;
}

function showPanel(name) {
  document.querySelectorAll(".editor-panel")
    .forEach(panel => {
      panel.hidden = panel.id !== name;
    });

  document.querySelectorAll(".dashboard-card")
    .forEach(card => {
      card.classList.toggle(
        "active",
        card.dataset.panel === name
      );
    });

  $(name).scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
}

function markChanged(section) {
  dirty.add(section);
  status("Unsaved changes");
}

let portraitUploadBusy = false;

function renderPortrait(card, artist, index) {
  const panel = document.createElement("div");
  panel.className = "portrait-editor";
  const heading = document.createElement("h3");
  heading.textContent = "Profile photo";
  panel.append(heading);
  if (validUrl(artist.photoUrl)) {
    const image = document.createElement("img");
    image.src = artist.photoUrl;
    image.alt = "Profile photo preview";
    panel.append(image);
  } else {
    const empty = document.createElement("p");
    empty.textContent = "No profile photo added yet.";
    panel.append(empty);
  }
  const label = document.createElement("label");
  label.htmlFor = "portrait-upload-" + index;
  label.textContent = "Choose or replace artist photo";
  const input = document.createElement("input");
  input.id = label.htmlFor;
  input.type = "file";
  input.accept = "image/jpeg,image/png,image/webp";
  input.disabled = portraitUploadBusy;
  const help = document.createElement("p");
  help.textContent = "JPG, PNG or WEBP · Up to 10 MB. Upload only photos you have permission to publish. Photos are stored publicly; publish changes to display them on the website.";
  panel.append(label,input,help);
  input.onchange = async () => {
    const file = input.files?.[0];
    if (!file || portraitUploadBusy) return;
    if (!confirm("Upload this public profile photo?")) {input.value="";return;}
    const types = {"image/jpeg":"jpg","image/png":"png","image/webp":"webp"};
    if (!types[file.type] || file.size > 10000000 || !file.size) {
      status("Choose a nonempty JPG, PNG or WEBP photo under 10 MB.",true);input.value="";return;
    }
    portraitUploadBusy = true;
    const disabled = [];
    for (const control of document.querySelectorAll("#dashboard button, #dashboard input, #dashboard select, #dashboard textarea")) {
      if (!control.disabled) {control.disabled=true;disabled.push(control);}
    }
    try {
      status("Uploading artist photo…");
      if (!(await verifyOwner())) return;
      const path = "artist-portraits/" + crypto.randomUUID() + "." + types[file.type];
      const bucket = db.storage.from("portfolio");
      const result = await bucket.upload(path,file,{contentType:file.type,cacheControl:"3600",upsert:false});
      if (result.error) throw result.error;
      const {data} = bucket.getPublicUrl(path);
      if (!validUrl(data.publicUrl)) throw new Error("Photo URL unavailable.");
      artist.photoUrl = data.publicUrl;
      markChanged("artists");
      status("Artist photo uploaded. Tap Publish Changes to display it on the website.");
    } catch(error) {
      status(error.message || "Artist photo upload failed.",true);
    } finally {
      portraitUploadBusy=false;
      for(const control of disabled) control.disabled=false;
      input.value="";
      render();
    }
  };
  if (artist.photoUrl) {
    const remove=document.createElement("button");
    remove.type="button";
    remove.textContent="Remove profile photo";
    remove.onclick=()=>{
      if(portraitUploadBusy || !confirm("Remove this photo from the profile? The uploaded file will remain in storage.")) return;
      delete artist.photoUrl;markChanged("artists");render();
    };
    panel.append(remove);
  }
  card.append(panel);
}


// Optimize new uploads only; retain original if conversion fails or is larger.
async function optimizeArtwork(file) {
  if(file.type==="image/png") return file; // Preserve transparency and line art.
  const url=URL.createObjectURL(file);
  try {
    const img=new Image();
    await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=url;});
    const scale=Math.min(1,1800/Math.max(img.naturalWidth,img.naturalHeight));
    const canvas=document.createElement("canvas");
    canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));
    canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
    const ctx=canvas.getContext("2d");
    if(!ctx)return file;
    ctx.drawImage(img,0,0,canvas.width,canvas.height);
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/webp",0.88));
    return blob && blob.type==="image/webp" && blob.size>0 && blob.size<file.size?blob:file;
  } catch { return file; } finally { URL.revokeObjectURL(url); }
}
function artworkFileStem(value) {
  return String(value||"").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,85)||"artwork";
}
const artworkStyles=[["","Style not specified"],["glitter","Glitter"],["embroidery","Embroidery / patch"],["realism","Realism"],["fine-line","Fine line"],["watercolor","Watercolor"],["traditional","Traditional"],["neo-traditional","Neo-traditional"],["floral","Floral"],["ornamental","Ornamental"],["cover-up","Cover-up"],["portrait","Portrait"],["illustrative","Illustrative"],["black-and-gray","Black and gray"],["color","Color"],["other","Other"]];

function renderArtistPortfolio(card, artist, index) {
  const panel=document.createElement("details");
  panel.className="artist-portfolio-editor";

  const photos=Array.isArray(artist.portfolio)?artist.portfolio:[];
  const summary=document.createElement("summary");
  summary.textContent="Individual portfolio ("+photos.length+" photos)";
  panel.append(summary);
  const help=document.createElement("p");
  help.textContent="Add multiple images of this artist’s own work. Choose the service and location for each image. Only publish photos you have permission to share.";
  panel.append(help);
  const label=document.createElement("label");label.htmlFor="artwork-upload-"+index;label.textContent="Upload artwork";
  const input=document.createElement("input");input.id=label.htmlFor;input.type="file";input.multiple=true;input.accept="image/jpeg,image/png,image/webp";input.disabled=portraitUploadBusy;
  const locLabel=document.createElement("label");locLabel.textContent="Location for new photos";
  const loc=document.createElement("select");
  const serviceLabel=document.createElement("label");serviceLabel.textContent="Service for new photos";
  const service=document.createElement("select");
  function options(select,entries,value){
    for(const [v,t] of entries){const opt=document.createElement("option");opt.value=v;opt.textContent=t;select.append(opt);}
    select.value=value;
  }
  const locations=[["","Select location"],["kentucky","Radcliff, Kentucky"],["alabama","Foley, Alabama"],["both","Both locations"]];
  const services=[["","Select service"],["tattoo","Tattoo"],["piercing","Piercing"]];
  loc.id="artwork-location-"+index;locLabel.htmlFor=loc.id;
  service.id="artwork-service-"+index;serviceLabel.htmlFor=service.id;
  options(loc,locations,"");options(service,services,"");
  const styleLabel=document.createElement("label");styleLabel.textContent="Tattoo style for new photos (optional)";
  const style=document.createElement("select");style.id="artwork-style-"+index;styleLabel.htmlFor=style.id;options(style,artworkStyles,"");
  const descLabel=document.createElement("label");descLabel.textContent="Description for new photos (optional; use only if accurate for every selected photo)";
  const desc=document.createElement("input");desc.id="artwork-desc-"+index;descLabel.htmlFor=desc.id;desc.placeholder="e.g. Pink glitter butterfly on forearm";desc.maxLength=180;
  panel.append(locLabel,loc,serviceLabel,service,styleLabel,style,descLabel,desc,label,input);
  const feedback=document.createElement("p");feedback.setAttribute("role","status");panel.append(feedback);
  input.onchange=async()=>{
    const files=Array.from(input.files||[]);
    if(!files.length||portraitUploadBusy)return;
    const location=loc.value, category=service.value, selectedStyle=category==="tattoo"?style.value:"", description=desc.value.trim();
    if(!location||!category){feedback.textContent="Choose a location and service first.";input.value="";return;}
    const types={"image/jpeg":"jpg","image/png":"png","image/webp":"webp"};
    if(files.some(f=>!types[f.type]||!f.size||f.size>10000000)){feedback.textContent="Each photo must be JPG, PNG or WEBP and no larger than 10 MB.";input.value="";return;}
    if(!confirm("Upload "+files.length+" public artwork photos?")){input.value="";return;}
    portraitUploadBusy=true;
    const disabled=[];
    for(const control of document.querySelectorAll("#dashboard button, #dashboard input, #dashboard select, #dashboard textarea")){
      if(!control.disabled){control.disabled=true;disabled.push(control);}
    }
    let uploaded=0;
    try{
      if(!(await verifyOwner()))return;
      const bucket=db.storage.from("portfolio");
      for(const file of files){
        feedback.textContent="Uploading "+(uploaded+1)+" of "+files.length+"…";
        status(feedback.textContent);
        const optimized=await optimizeArtwork(file);
        const stem=artworkFileStem([artist.name,category,selectedStyle,description,location].filter(Boolean).join(" "));
        const path="artist-artwork/"+stem+"-"+crypto.randomUUID()+"."+types[optimized.type];
        const result=await bucket.upload(path,optimized,{contentType:optimized.type,cacheControl:"86400",upsert:false});
        if(result.error)throw result.error;
        const {data}=bucket.getPublicUrl(path);
        if(!validUrl(data.publicUrl))throw new Error("Photo URL unavailable.");
        if(!Array.isArray(artist.portfolio))artist.portfolio=[];
        artist.portfolio.push({src:data.publicUrl,alt:description,style:selectedStyle,siteLocation:location,service:category});
        uploaded++;markChanged("artists");
      }
      status(uploaded+" artwork photos uploaded. Publish Changes to display them.");
    }catch(error){status(uploaded+" uploaded. "+(error.message||"Upload failed."),true);}
    finally{
      portraitUploadBusy=false;for(const control of disabled)control.disabled=false;
      input.value="";render();document.getElementById("artwork-upload-"+index)?.closest("details")?.setAttribute("open","");
    }
  };
  const grid=document.createElement("div");grid.className="artist-artwork-editor-grid";
  photos.forEach((photo,i)=>{
    const tile=document.createElement("div");tile.className="artist-artwork-editor-tile";
    if(validUrl(photo.src)){const img=document.createElement("img");img.src=photo.src;img.alt=photo.alt||"Artwork preview";img.loading="lazy";tile.append(img);}
    const caption=document.createElement("input");caption.type="text";caption.placeholder="Describe the visible artwork";caption.maxLength=180;caption.value=photo.alt||"";caption.setAttribute("aria-label","Artwork description "+(i+1));
    caption.oninput=()=>{photo.alt=caption.value;markChanged("artists");};
    const place=document.createElement("select");place.setAttribute("aria-label","Artwork location "+(i+1));options(place,locations,photo.siteLocation||"");place.onchange=()=>{photo.siteLocation=place.value;markChanged("artists");};
    const type=document.createElement("select");type.setAttribute("aria-label","Artwork service "+(i+1));options(type,services,photo.service||"");type.onchange=()=>{photo.service=type.value;markChanged("artists");};
    const remove=document.createElement("button");remove.type="button";remove.textContent="Remove artwork";
    remove.onclick=()=>{if(portraitUploadBusy||!confirm("Remove this image from the artist portfolio? The uploaded file remains in storage."))return;photos.splice(i,1);markChanged("artists");render();document.getElementById("artwork-upload-"+index)?.closest("details")?.setAttribute("open","");};
    const styleEdit=document.createElement("select");styleEdit.setAttribute("aria-label","Tattoo style "+(i+1));options(styleEdit,artworkStyles,photo.style||"");styleEdit.onchange=()=>{photo.style=styleEdit.value;markChanged("artists");};
    tile.append(caption,place,type,styleEdit,remove);grid.append(tile);
  });
  panel.append(grid);card.append(panel);
}

function renderList(section, elementId, fields) {
  const root = $(elementId);
  root.replaceChildren();

  const items = content[section].items;

  items.forEach((item, index) => {
    const card = document.createElement("div");
    card.className = "editor-item";

    if (section === "gallery" && validUrl(item.src)) {
      const img = document.createElement("img");
      img.src = item.src;
      img.alt = item.alt || "Portfolio artwork";
      img.loading = "lazy";
      card.appendChild(img);
    }

    if (section === "artists") renderPortrait(card,item,index);

    fields.forEach(([key, title]) => {
      const label = document.createElement("label");
      const input = document.createElement((key.endsWith("Status") || key === "siteLocation") ? "select" : "input");

      input.id = section + "-" + index + "-" + key;
      label.htmlFor = input.id;
      label.textContent = title;

      if (key === "siteLocation") {
        for (const [value, text] of [["", "Unassigned — not on location pages"], ["kentucky", "Radcliff, Kentucky"], ["alabama", "Foley, Alabama"], ["both", "Both locations"]]) {
          const option = document.createElement("option"); option.value = value; option.textContent = text; input.append(option);
        }
      } else if (key.endsWith("Status")) {
        for (const [value, label] of [["", "Not configured"], ["open", "Books open"], ["closed", "Books closed"], ["hidden", "Not at this location"]]) {
          const option = document.createElement("option");
          option.value = value;
          option.textContent = label;
          input.append(option);
        }
      } else {
        input.type = key.endsWith("Url") || key === "src" ? "url" : (/(?:Start|End)$/.test(key) || key === "expiration") ? "date" : "text";
      }
      input.value = item[key] || "";

      input.addEventListener("input", () => {
        item[key] = input.value;
        markChanged(section);
      });

      card.append(label, input);
    });

    if (section === "artists") renderArtistPortfolio(card,item,index);

    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "Remove";

    remove.onclick = () => {
      if (!confirm("Remove this item?")) return;

      items.splice(index, 1);
      markChanged(section);
      render();
    };

    card.appendChild(remove);
    root.appendChild(card);
  });
}

function renderReviewSettings() {
  const root=$("review-settings");
  root.replaceChildren();
  for(const [loc,title] of [["kentucky","Iron Orchid — Radcliff, Kentucky"],["alabama","Iron Orchid — Foley, Alabama"]]){
    const settings=content.reviews[loc] ||= {};
    const card=document.createElement("div");card.className="editor-item";
    const heading=document.createElement("h3");heading.textContent=title;card.append(heading);
    for(const [key,label,type] of [["listingUrl","Google Maps / reviews listing URL","url"],["writeUrl","Google leave-a-review URL","url"],["rating","Verified Google rating (optional, 1–5)","number"],["count","Verified number of Google reviews (optional)","number"],["checkedDate","Date verified (required for rating/count)","date"]]){
      const input=document.createElement("input");input.type=type;input.id="review-"+loc+"-"+key;input.value=settings[key]??"";
      if(key==="rating"){input.min="1";input.max="5";input.step="0.1";}
      if(key==="count"){input.min="1";input.step="1";}
      const caption=document.createElement("label");caption.htmlFor=input.id;caption.textContent=label;
      input.oninput=()=>{settings[key]=input.value;markChanged("reviews");};
      card.append(caption,input);
    }
    root.append(card);
  }
  renderList("reviews","testimonials-list",[["name","Approved customer display name"],["quote","Customer testimonial"],["siteLocation","Location (choose the actual location, not Both)"]]);
}
function validGoogleReviewUrl(value){
  if(!validUrl(value))return false;
  const url=new URL(value);
  return !url.username&&!url.password&&(
    (["google.com","www.google.com","maps.google.com"].includes(url.hostname)&&(url.pathname.startsWith("/maps")||url.hostname==="maps.google.com"))||
    (url.hostname==="maps.app.goo.gl")||
    (url.hostname==="g.page")||
    (url.hostname==="search.google.com"&&url.pathname.startsWith("/local/writereview"))
  );
}
function validateReviews(){
  for(const loc of ["kentucky","alabama"]){
    const v=content.reviews[loc]||{};
    for(const key of ["listingUrl","writeUrl"])if(v[key]&&!validGoogleReviewUrl(v[key]))throw new Error("Use a Google Maps or Google review link for "+loc+".");
    if(v.rating||v.count||v.checkedDate){
      if(!v.listingUrl||!v.rating||!v.count||!v.checkedDate||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(v.checkedDate)||isNaN(Date.parse(v.checkedDate))||v.checkedDate>new Date().toISOString().slice(0,10)||Number(v.rating)<1||Number(v.rating)>5||!Number.isFinite(Number(v.rating))||!Number.isInteger(Number(v.count))||Number(v.count)<1)throw new Error("Enter a verified rating, review count, listing URL and verification date for "+loc+", or clear the rating fields.");
    }
  }
  for(const t of content.reviews.items)if(!String(t.name||"").trim()||!String(t.quote||"").trim()||!["kentucky","alabama"].includes(t.siteLocation))throw new Error("Complete each testimonial’s name, text and actual location.");
}

function render() {
  $("analytics-id").value=content.analytics.measurementId||"";
  $("analytics-enabled").value=content.analytics.enabled||"off";
  renderReviewSettings();
  $("kentucky-booking").value =
    content.booking.kentucky || "";

  $("alabama-booking").value =
    content.booking.alabama || "";

  $("website-heading").value =
    content.services.heading || "";

  $("website-description").value =
    content.services.description || "";

  renderList("gallery", "portfolio-list", [
    ["src", "Image URL"],
    ["alt", "Image description"],
    ["siteLocation", "Show at location"]
  ]);

  renderList("artists", "artists-list", [
    ["name", "Artist name"],
    ["specialty", "Specialty"],
    ["location", "Location"],
    ["bio", "Biography"],
    ["bookingUrl", "Previous booking URL (reference only; no longer used publicly)"],
    ["alabamaStatus", "Foley booking status (Crystal, Jimmy and Dyllon)"],
    ["alabamaUrl", "Foley existing booking URL (optional general fallback)"],
    ["alabamaTattooUrl", "Foley tattoo booking URL"],
    ["alabamaPiercingUrl", "Foley piercing booking URL"],
    ["kentuckyStatus", "Radcliff booking status"],
    ["kentuckyUrl", "Radcliff existing booking URL (optional general fallback)"],
    ["kentuckyTattooUrl", "Radcliff tattoo booking URL"],
    ["kentuckyPiercingUrl", "Radcliff piercing booking URL"],
    ["kentuckyStart", "Kentucky guest visit starts (optional for residents)"],
    ["kentuckyEnd", "Kentucky guest visit ends (optional for residents)"]
  ]);

  renderList("services", "services-list", [
    ["name", "Service name"],
    ["description", "Description"],
    ["price", "Price"],
    ["siteLocation", "Show at location"]
  ]);

  renderList("locations", "locations-list", [
    ["name", "Location name"],
    ["address", "Address"],
    ["phone", "Phone number"],
    ["hours", "Business hours"],
    ["siteLocation", "Show at location"]
  ]);

  renderList("specials", "specials-list", [
    ["title", "Promotion title"],
    ["description", "Description"],
    ["price", "Price"],
    ["expiration", "Expiration date"],
    ["siteLocation", "Show at location"]
  ]);
}

async function loadContent() {
  const { data, error } = await db
    .from("website_content")
    .select("id,data,published");

  if (error) throw error;

  const existing = Object.fromEntries(
    data.map(row => [row.id, row])
  );

  const base = window.IRON_ORCHID || {};

  content = {
    booking: {
      kentucky: "",
      alabama: "",
      ...base.bookingUrls
    },
    gallery: {
      items: base.gallery || []
    },
    artists: { items: [] },
    services: {
      heading: "",
      description: "",
      items: []
    },
    locations: {
      items: [
        { name: "Radcliff, Kentucky" },
        { name: "Studio 251 — Foley, Alabama" }
      ]
    },
    specials: { items: [] },
    reviews: {kentucky:{},alabama:{},items:[]},
    analytics: {measurementId:"",enabled:"off"}
  };

  for (const key of Object.keys(content)) {
    const row = existing[key];

    if (row && row.published) {
      content[key] = row.data;
    }

    if (key !== "booking" && key !== "analytics" &&
        !Array.isArray(content[key].items)) {
      content[key].items = [];
    }
  }

  try {
    const saved = localStorage.getItem(
      "iron-orchid-owner-draft"
    );

    if (saved && confirm("Restore your saved draft?")) {
      const draft = JSON.parse(saved);
      for(const key of draft.sections || []) if(Object.hasOwn(content,key)&&draft.content?.[key]) content[key]=draft.content[key];
      dirty = new Set((draft.sections||[]).filter(key=>Object.hasOwn(content,key)));
    }
  } catch {
    status("Unable to restore local draft.", true);
  }

  render();
}

function validate() {
  if(dirty.has('analytics')){
    const id=String(content.analytics.measurementId||'').trim();
    if((id||content.analytics.enabled==='on')&&!/^G-[A-Z0-9]{4,20}$/.test(id))throw new Error('Enter a valid GA4 Measurement ID (G-...).');
    content.analytics.measurementId=id;
  }
  if(dirty.has('reviews'))validateReviews();
  for(const artist of content.artists.items) for(const photo of (Array.isArray(artist.portfolio)?artist.portfolio:[])) {
    if(!validUrl(photo.src)||!["kentucky","alabama","both"].includes(photo.siteLocation)||!["tattoo","piercing"].includes(photo.service)) throw new Error("Complete artwork location and service for "+artist.name+".");
  }
  for(const artist of content.artists.items) if(artist.photoUrl && !validUrl(artist.photoUrl)) throw new Error("Artist profile photos require HTTPS URLs.");
  for (const artist of content.artists.items) {
    for (const loc of ["kentucky", "alabama"]) {
      const urls = ["Url", "TattooUrl", "PiercingUrl"].map(key => String(artist[loc + key] || "").trim()).filter(Boolean);
      if (urls.some(url => !validUrl(url))) throw new Error("Use HTTPS for " + loc + " booking: " + artist.name);
      if (artist[loc + "Status"] === "open" && !urls.length) throw new Error("Add at least one individual " + loc + " booking link for " + artist.name);
    }
    const start = artist.kentuckyStart || "", end = artist.kentuckyEnd || "";
    const guest = /^(crystal|jimmy)\s+smalls$/i.test((artist.name || "").trim());
    if ((start || end || (guest && artist.kentuckyStatus === "open")) && (!start || !end || start > end)) throw new Error("Enter both valid Kentucky guest dates for " + artist.name);
  }
  for (const artist of content.artists.items) {
    if (artist.bookingUrl && !validUrl(artist.bookingUrl.trim())) {
      throw new Error("Individual booking links must use HTTPS: " + (artist.name || "Artist"));
    }
  }
  for (const url of [
    content.booking.kentucky,
    content.booking.alabama
  ]) {
    if (url && !validUrl(url)) {
      throw new Error("Booking links must use HTTPS.");
    }
  }

  for (const item of content.gallery.items) {
    if (!validUrl(item.src)) {
      throw new Error("Image links must use HTTPS.");
    }
  }
}

async function publish() {
  if(portraitUploadBusy) return;
  try {
    validate();

    if (!dirty.size) {
      status("No changes to publish.");
      return;
    }

    if (!confirm("Publish your changed sections?")) return;

    if (!(await verifyOwner())) return;

    $("publish").disabled = true;

    const rows = [...dirty].map(id => ({
      id,
      data: content[id],
      published: true,
      updated_at: new Date().toISOString()
    }));

    const result = await db
      .from("website_content")
      .upsert(rows, { onConflict: "id" })
      .select("id");

    if (result.error) throw result.error;

    if (result.data.length !== rows.length) {
      throw new Error("Not all sections were saved.");
    }

    dirty.clear();

    localStorage.removeItem(
      "iron-orchid-owner-draft"
    );

    status("Content published to database successfully.");
  } catch (error) {
    status(error.message || "Publishing failed.", true);
  } finally {
    $("publish").disabled = false;
  }
}

function bindEvents() {
  document.querySelectorAll("[data-panel]")
    .forEach(card => {
      card.onclick = () => showPanel(card.dataset.panel);
    });

  const bindings = [
    ["analytics-id", "analytics", "measurementId"],
    ["analytics-enabled", "analytics", "enabled"],
    ["kentucky-booking", "booking", "kentucky"],
    ["alabama-booking", "booking", "alabama"],
    ["website-heading", "services", "heading"],
    ["website-description", "services", "description"]
  ];

  bindings.forEach(([id, section, key]) => {
    $(id).oninput = () => {
      content[section][key] = $(id).value;
      markChanged(section);
    };
  });

  const additions = [
    ["add-artist", "artists"],
    ["add-service", "services"],
    ["add-special", "specials"],
    ["add-testimonial", "reviews"]
  ];

  additions.forEach(([id, section]) => {
    $(id).onclick = () => {
      content[section].items.push({});
      markChanged(section);
      render();
    };
  });

  $("photo-upload").disabled = false;

$("photo-upload").onchange = async () => {
  const input = $("photo-upload");
  const files = Array.from(input.files);

  if (!files.length) return;

  if (!confirm(
    "Upload these photos to public portfolio storage?"
  )) {
    input.value = "";
    return;
  }

  input.disabled = true;
  $("publish").disabled = true;

  let uploaded = 0;

  try {
    if (!(await verifyOwner())) return;

    for (const file of files) {
      const types = {
        "image/jpeg": "jpg",
        "image/png": "png",
        "image/webp": "webp"
      };

      const ext = types[file.type];

      if (!ext) {
        throw new Error(
          "Please select JPG, PNG or WEBP images."
        );
      }

      if (file.size > 10000000) {
        throw new Error(
          "Each photo must be under 10 MB."
        );
      }

      status(
        "Uploading photo " +
        (uploaded + 1) +
        " of " +
        files.length
      );

      const optimized=await optimizeArtwork(file);
      const path=artworkFileStem($("photo-description").value.trim())+"-"+crypto.randomUUID()+"."+types[optimized.type];

      const { error } = await db.storage
        .from("portfolio")
        .upload(path, optimized, {
          contentType: optimized.type,
          cacheControl: "86400",
          upsert: false
        });

      if (error) throw error;

      const { data } = db.storage
        .from("portfolio")
        .getPublicUrl(path);

      content.gallery.items.push({
        src: data.publicUrl,
        alt: $("photo-description").value.trim()
      });

      uploaded++;
      dirty.add("gallery");
    }

    status(
      uploaded + " photos uploaded successfully."
    );

  } catch (error) {
    status(
      uploaded + " uploaded. " + error.message,
      true
    );

  } finally {
    input.value = "";
    input.disabled = false;
    $("publish").disabled = false;
    render();
  }
};

  $("add-photo").onclick = () => {
    const src = $("photo-url").value.trim();

    if (!validUrl(src)) {
      status("Enter a valid HTTPS image URL.", true);
      return;
    }

    content.gallery.items.push({
      src,
      alt: $("photo-description").value.trim()
    });

    $("photo-url").value = "";
    $("photo-description").value = "";

    markChanged("gallery");
    render();
  };

  $("save-draft").onclick = () => {
    try {
      localStorage.setItem(
        "iron-orchid-owner-draft",
        JSON.stringify({
          content,
          sections: [...dirty]
        })
      );

      status("Draft saved on this device.");
    } catch {
      status("Draft could not be saved.", true);
    }
  };

  $("publish").onclick = publish;

  $("sign-out").onclick = async () => {
    if (dirty.size &&
        !confirm("Sign out with unsaved changes?")) return;

    const { error } = await db.auth.signOut();

    if (error) {
      status(error.message, true);
      return;
    }

    location.replace("admin.html");
  };
}

async function initialize() {
  try {
    if (!window.IRON_ORCHID_DB) {
      throw new Error(
        "Database connection setup is not complete."
      );
    }

    db = window.IRON_ORCHID_DB;

    if (!(await verifyOwner())) return;

    await loadContent();
    bindEvents();

    $("loading").hidden = true;
    $("dashboard").hidden = false;

    db.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        $("dashboard").hidden = true;
        location.replace("admin.html");
      }
    });
  } catch (error) {
    $("loading").textContent =
      error.message || "Unable to load dashboard.";
  }
}

initialize();
