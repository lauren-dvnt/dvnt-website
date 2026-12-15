(() => {
  'use strict';
  document.documentElement.classList.add('js');
  const menu = document.querySelector('.menu-toggle');
  const nav = document.getElementById('main-nav');
  if (menu && nav) {
    menu.hidden = false;
    menu.addEventListener('click', () => {
      const open = menu.getAttribute('aria-expanded') !== 'true';
      menu.setAttribute('aria-expanded', String(open));
      nav.classList.toggle('is-open', open);
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
        menu.setAttribute('aria-expanded', 'false');
        nav.classList.remove('is-open');
        menu.focus();
      }
    });
  }
  const consentKey = 'dvnt_consent_v1';
  const panel = document.querySelector('.cookie-panel');
  let consent = null;
  try { consent = localStorage.getItem(consentKey); } catch (_) { /* Preferences still work for this page. */ }
  let analyticsLoaded = false;
  const production = ['dvnt.ai', 'www.dvnt.ai'].includes(location.hostname);
  const campaignKey = 'dvnt_campaign_v1';
  function campaignContext() {
    if (consent !== 'accepted') return {};
    let saved = {};
    try { saved = JSON.parse(sessionStorage.getItem(campaignKey) || '{}'); } catch (_) { /* Storage is optional. */ }
    const query = new URLSearchParams(location.search);
    const incoming = {};
    for (const key of ['utm_source', 'utm_medium', 'utm_campaign']) {
      const value = query.get(key);
      if (value && /^[a-z0-9 _./-]{1,100}$/i.test(value)) incoming[key] = value;
    }
    const context = Object.keys(incoming).length ? incoming : saved;
    try { sessionStorage.setItem(campaignKey, JSON.stringify(context)); } catch (_) { /* Storage is optional. */ }
    return context;
  }
  function entryContext() {
    if (consent !== 'accepted' || !production) return {};
    const key = 'dvnt_entry_v1';
    try {
      const saved = JSON.parse(sessionStorage.getItem(key) || 'null');
      if (saved) return saved;
    } catch (_) {}
    const entry = {};
    const canonical = document.querySelector('link[rel="canonical"]');
    if (canonical && canonical.href.startsWith('https://dvnt.ai/') && !canonical.href.endsWith('/404')) entry.landing_page = canonical.href;
    const sources = ['chatgpt.com','chat.openai.com','perplexity.ai','claude.ai','copilot.microsoft.com','gemini.google.com','google.com','google.co.uk','bing.com','linkedin.com','facebook.com','instagram.com'];
    if (document.referrer) {
      try {
        const host = new URL(document.referrer).hostname;
        entry.referral_source = sources.find(site => host === site || host.endsWith('.' + site)) || (host === location.hostname ? 'internal' : 'other');
      } catch (_) {}
    }
    try { sessionStorage.setItem(key, JSON.stringify(entry)); } catch (_) {}
    return entry;
  }
  function loadAnalytics() {
    if (!production || analyticsLoaded || consent !== 'accepted') return;
    analyticsLoaded = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('consent', 'default', { analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
    window.gtag('js', new Date());
    // Keep query-string personal information out of the analytics page URL.
    entryContext();
    const campaign = campaignContext();
    const settings = { page_location: location.origin + location.pathname };
    for (const [key, value] of Object.entries(campaign)) settings[key.replace('utm_', 'campaign_')] = value;
    if (settings.campaign_campaign) { settings.campaign_name = settings.campaign_campaign; delete settings.campaign_campaign; }
    window.gtag('config', 'G-26TXMBGLW4', settings);
    const ga = document.createElement('script');
    ga.async = true; ga.src = 'https://www.googletagmanager.com/gtag/js?id=G-26TXMBGLW4';
    document.head.appendChild(ga);
    if (document.getElementById('calculator')) return;
    window.clarity = window.clarity || function () { (window.clarity.q = window.clarity.q || []).push(arguments); };
    window.clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: 'granted' });
    const clarity = document.createElement('script');
    clarity.async = true; clarity.src = 'https://www.clarity.ms/tag/wpgu44cm6d';
    document.head.appendChild(clarity);
  }
  function track(name, data = {}) {
    if (consent === 'accepted' && typeof window.gtag === 'function') window.gtag('event', name, data);
  }
  function clearAnalyticsCookies() {
    document.cookie.split(';').forEach(cookie => {
      const name = cookie.split('=')[0].trim();
      if (!/^(_ga|_gid|_gat|_clck|_clsk)/.test(name)) return;
      ['', location.hostname, '.dvnt.ai'].forEach(domain => {
        document.cookie = `${name}=; Max-Age=0; path=/; SameSite=Lax${domain ? '; domain=' + domain : ''}`;
      });
    });
  }
  if (panel) {
    panel.hidden = consent === 'accepted' || consent === 'rejected';
    let previousFocus = null;
    document.querySelectorAll('[data-cookie-settings]').forEach(control => {
      control.hidden = false;
      control.addEventListener('click', () => { previousFocus = control; panel.hidden = false; panel.querySelector('button').focus(); });
    });
    panel.querySelectorAll('[data-consent]').forEach(control => control.addEventListener('click', () => {
      const wasLoaded = analyticsLoaded;
      consent = control.dataset.consent;
      try { localStorage.setItem(consentKey, consent); } catch (_) { /* Storage can be blocked. */ }
      panel.hidden = true;
      if (consent === 'accepted') loadAnalytics();
      else {
        if (wasLoaded) {
          window.gtag('consent', 'update', { analytics_storage: 'denied' });
          if (window.clarity) window.clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: 'denied' });
        }
        clearAnalyticsCookies();
        try { sessionStorage.removeItem(campaignKey); sessionStorage.removeItem('dvnt_entry_v1'); } catch (_) { /* Storage is optional. */ }
        if (wasLoaded) location.reload();
      }
      if (previousFocus) previousFocus.focus();
    }));
  }
  loadAnalytics();
  document.querySelectorAll('a[href^="mailto:"]').forEach(link => link.addEventListener('click', () => track('contact_email_click')));
  document.querySelectorAll('a[download]').forEach(link => link.addEventListener('click', () => track('brief_download')));
  const calculator = document.getElementById('calculator');
  if (calculator) {
    const ids = ['marginA','marginB','current','target'];
    const fields = ids.map(id => document.getElementById(id));
    const results = document.getElementById('comparison');
    const fmt = new Intl.NumberFormat('en-GB', {maximumFractionDigits:2});
    const amount = value => Math.abs(value) < 1e-9 ? '0' : (Math.abs(value)<0.005 || Math.abs(value)>1e6 ? value.toExponential(2) : fmt.format(value));
    const multiple = margin => margin > 0 ? amount(100 / margin) + '×' : 'No finite ROAS';
    function update() {
      const [a,b,ratio,target] = fields.map(field => field.valueAsNumber);
      if (fields.some(f => !f.validity.valid || !Number.isFinite(f.valueAsNumber)) || ratio <= 0 || !Number.isFinite(100/ratio)) {
        results.textContent = 'Enter both margins and a target between 0 and 100%, and a ROAS greater than zero.';
        return;
      }
      const cost = 100 / ratio;
      const row = (label,x,y) => '<div><span>'+label+'</span><strong>'+x+'</strong><strong>'+y+'</strong></div>';
      const achieves = value => value - cost + 1e-9 >= target;
      const verdict = achieves(a) && achieves(b) ? 'Both ranges meet your target.' :
        achieves(a) ? 'Only range A meets your target.' : achieves(b) ? 'Only range B meets your target.' : 'Neither range meets your target.';
      results.innerHTML = row('Measure','Range A','Range B') +
        row('Break-even ROAS', multiple(a), multiple(b)) +
        row('ROAS for target', multiple(a-target), multiple(b-target)) +
        row('Left after ads', amount(a-cost)+'%', amount(b-cost)+'%') +
        '<p>Ads take '+amount(cost)+'% of sales. '+verdict+'</p>';
    }
    let used = false;
    fields.forEach(f => f.addEventListener('input', () => {
      update();
      if (!used) { track('roas_calculator_used'); used = true; }
    }));
    document.getElementById('calc-reset').addEventListener('click', () => {
      fields.forEach(f => { f.value = f.defaultValue; });
      update();
    });
    update();
  }

  document.querySelectorAll('a[href^="/contact/"]').forEach(link => link.addEventListener('click', () => track('enquiry_click')));
  const form = document.querySelector('.enquiry-form');
  if (!form) return;
  const status = document.querySelector('.form-status');
  const submit = form.querySelector('button[type="submit"]');
  const interest = form.querySelector('[name="interest"]');
  const params = new URLSearchParams(location.search);
  const topics = new Map([
    ['search', 'Google Ads and Shopping'], ['social', 'Meta ads'],
    ['measurement', 'Measurement and attribution'], ['strategy', 'Media strategy'],
    ['review', 'Paid media review']
  ]);
  const selection = topics.get(params.get('interest'));
  if (interest && selection) interest.value = selection;
  const intro = document.getElementById('brief-intro');
  if (intro && interest) {
    const original = intro.textContent;
    const updateIntro = () => {
      intro.textContent = interest.value === 'Paid media review' ?
        'Which channel should we review alongside GA4? Tell us what looks unusual. We’ll reply by email to agree the scope of the free pilot.' : original;
    };
    interest.addEventListener('change', updateIntro);
    updateIntro();
  }
  let started = false;
  form.addEventListener('focusin', () => { if (!started) { started = true; track('enquiry_start'); } });
  let sending = false;
  form.addEventListener('submit', async event => {
    if (!window.fetch || !window.FormData) return;
    event.preventDefault();
    if (sending || !form.reportValidity()) return;
    if (form.elements._gotcha && form.elements._gotcha.value) return;
    sending = true; submit.disabled = true; submit.textContent = 'Sending…';
    status.hidden = true; status.classList.remove('error');
    const payload = new FormData(form);
    payload.set('source_page', location.origin + location.pathname);
    for (const [key, value] of Object.entries({...entryContext(), ...campaignContext()})) payload.set(key, value);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetch(form.action, { method: 'POST', body: payload, headers: { Accept: 'application/json' }, signal: controller.signal });
      if (!response.ok) throw new Error('The enquiry service could not accept this request.');
      const topic = [...topics].find(([,label]) => label === interest.value);
      track('generate_lead', { method: 'website_form', service_category: topic ? topic[0] : interest.value === 'Ongoing agency support' ? 'agency' : 'other' });
      form.reset();
      form.hidden = true;
      status.hidden = false;
      status.textContent = 'Thank you. Your enquiry has been sent to DVNT. We will get back to you using the email address you provided.';
      status.focus();
    } catch (_) {
      track('enquiry_error');
      status.hidden = false; status.classList.add('error');
      status.textContent = 'We couldn’t confirm your enquiry was sent. Your details are still here. Please try again, or email ';
      const email = document.createElement('a');
      email.href = 'mailto:enquiries@dvnt.ai';
      email.textContent = 'enquiries@dvnt.ai';
      status.appendChild(email);
      status.focus();
    } finally {
      clearTimeout(timeout);
      sending = false; submit.disabled = false; submit.textContent = 'Send your enquiry ↗';
    }
  });
})();
