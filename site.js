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
  function loadAnalytics() {
    if (!production || analyticsLoaded || consent !== 'accepted') return;
    analyticsLoaded = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('consent', 'default', { analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
    window.gtag('js', new Date());
    // Keep query-string personal information out of the analytics page URL.
    const campaign = campaignContext();
    const settings = { page_location: location.origin + location.pathname };
    for (const [key, value] of Object.entries(campaign)) settings[key.replace('utm_', 'campaign_')] = value;
    if (settings.campaign_campaign) { settings.campaign_name = settings.campaign_campaign; delete settings.campaign_campaign; }
    window.gtag('config', 'G-26TXMBGLW4', settings);
    const ga = document.createElement('script');
    ga.async = true; ga.src = 'https://www.googletagmanager.com/gtag/js?id=G-26TXMBGLW4';
    document.head.appendChild(ga);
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
          window.clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: 'denied' });
        }
        clearAnalyticsCookies();
        try { sessionStorage.removeItem(campaignKey); } catch (_) { /* Storage is optional. */ }
        if (wasLoaded) location.reload();
      }
      if (previousFocus) previousFocus.focus();
    }));
  }
  loadAnalytics();
  document.querySelectorAll('a[href^="mailto:"]').forEach(link => link.addEventListener('click', () => track('contact_email_click')));
  document.querySelectorAll('a[download]').forEach(link => link.addEventListener('click', () => track('brief_download')));
  const form = document.querySelector('.enquiry-form');
  if (!form) return;
  const status = document.querySelector('.form-status');
  const submit = form.querySelector('button[type="submit"]');
  const interest = form.querySelector('[name="interest"]');
  const params = new URLSearchParams(location.search);
  if (interest && params.get('interest') === 'review') interest.value = 'Paid media review';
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
    for (const [key, value] of Object.entries(campaignContext())) payload.set(key, value);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetch(form.action, { method: 'POST', body: payload, headers: { Accept: 'application/json' }, signal: controller.signal });
      if (!response.ok) throw new Error('The enquiry service could not accept this request.');
      track('generate_lead', { method: 'website_form' });
      form.reset();
      form.hidden = true;
      status.hidden = false;
      status.textContent = 'Thank you. Your enquiry has been sent to DVNT. We will get back to you using the email address you provided.';
      status.focus();
    } catch (_) {
      status.hidden = false; status.classList.add('error');
      status.textContent = 'We couldn’t confirm your enquiry was sent. Your details are still here. Please try again, or email enquiries@dvnt.ai.';
      status.focus();
    } finally {
      clearTimeout(timeout);
      sending = false; submit.disabled = false; submit.textContent = 'Send your enquiry ↗';
    }
  });
})();
