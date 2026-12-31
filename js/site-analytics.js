(() => {
  "use strict";

  const settings = document.currentScript?.dataset || {};
  const measurementId = settings.measurementId || "";
  const allowedHosts = (settings.allowedHosts || "").split(",");
  const production = allowedHosts.includes(location.hostname);
  if (!/^G-[A-Z0-9]+$/.test(measurementId)) return;
  if (document.querySelector("#analytics-consent")) return;

  const storageKey = `analytics-consent-${measurementId}-v1`;
  const focusKey = storageKey + "-return-focus";
  const lifetime = 180 * 24 * 60 * 60 * 1000;
  const disableKey = `ga-disable-${measurementId}`;
  let started = false;
  let consent = null;
  let returnFocus = null;

  function readConsent() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (saved && ["granted", "denied"].includes(saved.choice) &&
          Number.isFinite(saved.expires) && saved.expires > Date.now()) {
        return saved.choice;
      }
    } catch { /* Storage can be unavailable in private or restricted browsers. */ }
    return null;
  }

  function saveConsent(choice) {
    consent = choice;
    try {
      localStorage.setItem(storageKey, JSON.stringify({choice, expires: Date.now() + lifetime}));
    } catch {
      // When storage is full, an older grant must not survive withdrawal on reload.
      if (choice === "denied") {
        try { localStorage.removeItem(storageKey); } catch { /* Storage is restricted. */ }
      }
    }
  }

  // Page/referrer queries and fragments are not sent to Analytics.
  function cleanUrl(value) {
    try {
      const url = new URL(value);
      return /^https?:$/.test(url.protocol) ? url.origin + url.pathname : "";
    } catch { return ""; }
  }

  // Forward only the approved Instagram bio labels, never arbitrary URL data.
  // Untagged searches/referrals keep their original referrer for GA4 attribution.
  function campaignAttribution(value) {
    try {
      const params = new URL(value).searchParams;
      const expected = {utm_source: "instagram", utm_medium: "social", utm_campaign: "bio"};
      if (!Object.entries(expected).every(([key, label]) => {
        const values = params.getAll(key);
        return values.length === 1 && values[0] === label;
      })) return {};
      return {campaign_source: "instagram", campaign_medium: "social", campaign_name: "bio"};
    } catch { return {}; }
  }

  function clearAnalyticsCookies() {
    const names = ["_ga", `_ga_${measurementId.slice(2)}`];
    const hostParts = location.hostname.split(".");
    const domains = [""];
    for (let i = 0; i < hostParts.length - 1; i++) {
      domains.push(`; Domain=${hostParts.slice(i).join(".")}`);
    }
    names.forEach((name) => domains.forEach((domain) => {
      document.cookie = `${name}=; Max-Age=0; Path=/${domain}; SameSite=Lax`;
    }));
  }

  function startAnalytics() {
    if (started || consent !== "granted" || !production) return;
    started = true;
    window[disableKey] = false;
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    window.gtag("consent", "default", {
      analytics_storage: "denied", ad_storage: "denied",
      ad_user_data: "denied", ad_personalization: "denied",
    });
    window.gtag("consent", "update", {analytics_storage: "granted"});
    window.gtag("set", "ads_data_redaction", true);
    window.gtag("js", new Date());
    window.gtag("config", measurementId, {
      ...campaignAttribution(location.href),
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      cookie_expires: lifetime / 1000,
      cookie_flags: "SameSite=Lax;Secure",
      page_location: cleanUrl(location.href),
      page_referrer: cleanUrl(document.referrer),
    });
    window.gtag("event", "page_view", {
      send_to: measurementId,
      page_location: cleanUrl(location.href),
      page_referrer: cleanUrl(document.referrer),
      page_title: document.title,
    });

    const tag = document.createElement("script");
    tag.async = true;
    tag.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
    document.head.append(tag);
  }

  function stopAnalytics() {
    window[disableKey] = true;
    clearAnalyticsCookies();
    // Reload removes Google's runtime after a withdrawal; next load stays untagged.
    if (started) {
      if (document.activeElement === preferences) {
        try { sessionStorage.setItem(focusKey, "1"); } catch { /* Storage is optional. */ }
      }
      location.reload();
    }
  }

  function contactEvent(href) {
    try {
      const url = new URL(href, location.href);
      if (url.protocol === "tel:") return "phone_click";
      if (url.protocol === "mailto:") return "email_click";
      if (url.hostname === "wa.me" || url.hostname === "api.whatsapp.com") return "whatsapp_click";
      if ((["www.google.com", "google.com", "maps.google.com"].includes(url.hostname) &&
           (url.pathname.startsWith("/maps") || url.hostname === "maps.google.com")) ||
          url.hostname === "maps.app.goo.gl") return "directions_click";
    } catch { /* Ignore malformed or unrelated links. */ }
    return null;
  }

  function trackContact(event) {
    if (consent !== "granted" || !started || window[disableKey]) return;
    if (event.type === "auxclick" && event.button !== 1) return;
    const link = event.target?.closest?.("a[href]");
    if (!link) return;
    const name = contactEvent(link.href);
    if (!name) return;
    const area = link.closest("header, footer, section[id]");
    const placement = link.classList?.contains("mobile-whatsapp")
      ? "floating" : area?.id || area?.tagName.toLowerCase() || "floating";
    window.gtag("event", name, {
      send_to: measurementId,
      link_placement: placement,
      page_location: cleanUrl(location.href),
    });
  }
  document.addEventListener("click", trackContact);
  document.addEventListener("auxclick", trackContact);

  const copy = {
    pt: {
      title: "Cookies e privacidade",
      description: "Para melhorar o site, podemos usar cookies do Google Analytics para medir visitas e cliques nos contactos?",
      optional: "Podes alterar a tua escolha no rodapé.",
      customTitle: "Escolhe o que podemos medir",
      analyticsText: "Permitir cookies para medir visitas às páginas e cliques nos contactos. O conteúdo das mensagens fica de fora.",
      details: "Como a Google utiliza os dados",
      accept: "Aceitar", reject: "Recusar", customize: "Personalizar",
      save: "Guardar escolhas", close: "Fechar sem alterar",
      preferences: "Preferências de privacidade",
    },
    en: {
      title: "Cookies and privacy",
      description: "Can we use Google Analytics cookies to count page visits and clicks on contact links to improve the site?",
      optional: "You can change your choice in the footer.",
      customTitle: "Choose what we can measure",
      analyticsText: "Allow cookies to count page visits and clicks on contact links. We exclude message content from these statistics.",
      details: "How Google uses data",
      accept: "Accept", reject: "Decline", customize: "Customize",
      save: "Save choices", close: "Close without saving",
      preferences: "Privacy preferences",
    },
  };

  function element(tag, className) {
    const item = document.createElement(tag);
    if (className) item.className = className;
    return item;
  }
  let customizing = false;
  const banner = element("section", "analytics-consent");
  banner.id = "analytics-consent";
  banner.hidden = true;
  banner.setAttribute("aria-labelledby", "analytics-consent-title");
  const content = element("div", "analytics-consent-copy");
  const heading = element("h2");
  heading.id = "analytics-consent-title";
  const description = element("p");
  const optional = element("p");
  const option = element("label", "analytics-option");
  option.id = "analytics-options";
  const analytics = element("input");
  analytics.type = "checkbox";
  analytics.autocomplete = "off";
  analytics.id = "analytics-usage-choice";
  const optionCopy = element("span");
  const name = element("strong");
  name.textContent = "Google Analytics";
  const explanation = element("span");
  optionCopy.append(name, explanation);
  option.append(analytics, optionCopy);
  const details = element("a");
  details.href = "https://policies.google.com/technologies/partner-sites";
  details.target = "_blank";
  details.rel = "noopener noreferrer";
  content.append(heading, description, option, optional, details);
  const actions = element("div", "analytics-consent-actions");
  const accept = element("button", "analytics-accept");
  const reject = element("button", "analytics-decline-all");
  const customize = element("button", "analytics-customize");
  customize.setAttribute("aria-controls", option.id);
  const close = element("button", "analytics-consent-close");
  for (const button of [accept, reject, customize, close]) button.type = "button";
  actions.append(accept, reject, customize, close);
  banner.append(content, actions);
  const skipLink = document.querySelector(".skip-link");
  if (skipLink) skipLink.after(banner);
  else document.body.append(banner);
  if (typeof ResizeObserver === "function") {
    new ResizeObserver(([entry]) => {
      if (banner.hidden) return;
      const box = entry.borderBoxSize?.[0] || entry.borderBoxSize;
      const height = box?.blockSize ?? banner.offsetHeight;
      document.documentElement.style.setProperty("--consent-height", Math.ceil(height) + "px");
    }).observe(banner, {box: "border-box"});
  }

  const preferencesRow = element("div", "analytics-preferences");
  const preferences = element("button");
  preferences.type = "button";
  preferences.setAttribute("aria-controls", banner.id);
  preferences.setAttribute("aria-expanded", "false");
  preferencesRow.append(preferences);
  (document.querySelector("footer") || document.body).append(preferencesRow);

  function translate() {
    const language = document.documentElement.lang.startsWith("en") ? "en" : "pt";
    const words = copy[language];
    heading.textContent = customizing ? words.customTitle : words.title;
    description.textContent = words.description;
    explanation.textContent = words.analyticsText;
    optional.textContent = words.optional;
    details.textContent = words.details;
    accept.textContent = customizing ? words.save : words.accept;
    reject.textContent = words.reject;
    customize.textContent = words.customize;
    close.textContent = words.close;
    preferences.textContent = words.preferences;
  }
  translate();
  new MutationObserver(translate).observe(document.documentElement, {attributes: true, attributeFilter: ["lang"]});

  function hideBanner() {
    const inside = document.activeElement && banner.contains(document.activeElement);
    const destination = inside && (returnFocus || (document.activeElement.matches(":focus-visible") && skipLink));
    banner.hidden = true;
    document.body.classList.remove("analytics-consent-open");
    preferences.setAttribute("aria-expanded", "false");
    returnFocus = null;
    if (destination) destination.focus({preventScroll: true});
  }
  function showBanner(custom = false) {
    customizing = custom;
    description.hidden = custom;
    option.hidden = !custom;
    customize.hidden = custom;
    close.hidden = !custom;
    analytics.checked = consent === "granted";
    translate();
    banner.hidden = false;
    banner.scrollTop = content.scrollTop = 0;
    document.body.classList.add("analytics-consent-open");
    preferences.setAttribute("aria-expanded", "true");
    if (custom) analytics.focus();
  }
  function closeDraft() {
    if (returnFocus || consent) hideBanner();
    else {
      showBanner();
      customize.focus();
    }
  }
  function applyChoice(allow) {
    const next = allow ? "granted" : "denied";
    if (next !== consent) saveConsent(next);
    hideBanner();
    if (allow) startAnalytics();
    else stopAnalytics();
  }
  accept.addEventListener("click", () => applyChoice(!customizing || analytics.checked));
  reject.addEventListener("click", () => applyChoice(false));
  customize.addEventListener("click", () => showBanner(true));
  close.addEventListener("click", closeDraft);
  preferences.addEventListener("click", () => { returnFocus = preferences; showBanner(true); });
  banner.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && customizing) {
      event.preventDefault();
      closeDraft();
    }
  });
  function syncConsent() {
    consent = readConsent();
    if (consent !== "granted") stopAnalytics();
    else startAnalytics();
    if (!consent) showBanner(); else hideBanner();
  }
  window.addEventListener("storage", (event) => {
    if (event.key === storageKey || event.key === null) syncConsent();
  });
  window.addEventListener("pageshow", event => { if (event.persisted) syncConsent(); });

  syncConsent();
  try {
    if (sessionStorage.getItem(focusKey) === "1") {
      sessionStorage.removeItem(focusKey);
      if (consent === "denied") preferences.focus();
    }
  } catch { /* The preference remains usable without session storage. */ }
})();
