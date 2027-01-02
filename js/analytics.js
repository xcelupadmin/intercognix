/* Intercognix folio analytics. Measurement ID lives only here. */
(function () {
  var MEASUREMENT_ID = 'G-D5RVFK3QTB';
  var CONSENT_KEY = 'intercognix_analytics_consent';
  var CONSENT_REGIONS = [
    'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU',
    'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES',
    'SE', 'IS', 'LI', 'NO', 'GB', 'CH'
  ];
  var ATLANTIC_CONSENT_ZONES = {
    'Atlantic/Reykjavik': true,
    'Atlantic/Canary': true,
    'Atlantic/Madeira': true,
    'Atlantic/Faroe': true,
    'Atlantic/Azores': true,
    'Atlantic/Jan_Mayen': true,
    'Arctic/Longyearbyen': true
  };

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = gtag;

  gtag('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: 'denied',
    region: CONSENT_REGIONS
  });
  gtag('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: 'granted'
  });

  function readChoice() {
    try {
      var value = localStorage.getItem(CONSENT_KEY);
      return value === 'granted' || value === 'denied' ? value : null;
    } catch (err) {
      return null;
    }
  }

  function writeChoice(value) {
    try { localStorage.setItem(CONSENT_KEY, value); } catch (err) {}
  }

  function readTimeZone() {
    try {
      var zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      return zone || null;
    } catch (err) {
      return null;
    }
  }

  function consentRequired(zone) {
    if (!zone) return true;
    if (zone.indexOf('Europe/') === 0) return true;
    return !!ATLANTIC_CONSENT_ZONES[zone];
  }

  function applyAnalyticsConsent(granted) {
    gtag('consent', 'update', {
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
      analytics_storage: granted ? 'granted' : 'denied'
    });
  }

  var zone = readTimeZone();
  var needsNotice = consentRequired(zone);
  var stored = readChoice();
  if (stored === 'granted') applyAnalyticsConsent(true);
  else if (stored === 'denied') applyAnalyticsConsent(false);
  else if (needsNotice) applyAnalyticsConsent(false);

  gtag('js', new Date());
  gtag('config', MEASUREMENT_ID);

  var tag = document.createElement('script');
  tag.async = true;
  tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + MEASUREMENT_ID;
  document.head.appendChild(tag);

  function track(name, params) {
    gtag('event', name, params || {});
  }

  function cleanText(value) {
    return String(value || '').replace(/\s+/g, ' ').replace(/→/g, '').trim();
  }

  function specimenId(href) {
    var match = String(href || '').match(/intercognix-(candidate-\d+|\d+)\.html/i);
    return match ? match[1] : null;
  }

  function isSpecimenPage() {
    return /intercognix-(?:candidate-)?\d+\.html$/i.test(location.pathname);
  }

  function injectStyle() {
    if (document.getElementById('analytics-style')) return;
    var style = document.createElement('style');
    style.id = 'analytics-style';
    style.textContent = [
      '.analytics-note{margin-top:.7rem;font-size:.9rem;font-style:italic;color:var(--ink-faded,#6f5f4b)}',
      '.analytics-prefs{display:inline;margin-top:.35rem;padding:0;border:none;border-bottom:1px solid rgba(140,59,36,.4);background:none;color:var(--red-ink,#8c3b24);font-family:\'EB Garamond\',serif;font-size:.92rem;font-style:italic;cursor:pointer}',
      '.analytics-prefs:hover{border-color:var(--red-ink,#8c3b24)}',
      '.analytics-notice{position:fixed;left:50%;bottom:1rem;transform:translateX(-50%);z-index:40;width:min(36rem,calc(100vw - 1.5rem));padding:.85rem 1rem .9rem;background:#f6efdc;border:1px solid rgba(43,33,23,.28);box-shadow:2px 3px 0 rgba(43,33,23,.12);color:#2b2117;font-family:\'EB Garamond\',serif}',
      '.analytics-notice p{margin:0;font-size:.95rem;line-height:1.45;font-style:italic}',
      '.analytics-notice .analytics-actions{display:flex;flex-wrap:wrap;gap:.45rem .9rem;margin-top:.55rem}',
      '.analytics-notice button{padding:0;border:none;border-bottom:1px solid rgba(140,59,36,.45);background:none;color:#8c3b24;font-family:\'EB Garamond\',serif;font-size:.95rem;font-style:italic;cursor:pointer}',
      '.analytics-notice button:hover{border-color:#8c3b24}',
      '@media(max-width:400px){.analytics-notice{bottom:.6rem;padding:.7rem .8rem .75rem}.analytics-notice p{font-size:.92rem}}'
    ].join('');
    document.head.appendChild(style);
  }

  var notice = null;

  function hideNotice() {
    if (notice) notice.hidden = true;
  }

  function showNotice() {
    injectStyle();
    if (!notice) {
      notice = document.createElement('aside');
      notice.className = 'analytics-notice';
      notice.setAttribute('role', 'dialog');
      notice.setAttribute('aria-modal', 'false');
      notice.setAttribute('aria-label', 'Analytics preferences');
      notice.innerHTML = '<p>A quiet count is kept of how this folio is read. It is not used for advertising, and the count may be declined.</p><div class="analytics-actions"><button type="button" data-consent="granted">Accept</button><button type="button" data-consent="denied">Decline</button></div>';
      notice.addEventListener('click', function (event) {
        var button = event.target.closest('button[data-consent]');
        if (!button) return;
        var choice = button.getAttribute('data-consent');
        writeChoice(choice);
        applyAnalyticsConsent(choice === 'granted');
        hideNotice();
      });
      document.body.appendChild(notice);
    }
    notice.hidden = false;
  }

  function mountFooter() {
    var host = document.querySelector('.colophon') || document.querySelector('.site-colophon');
    if (!host || host.querySelector('.analytics-prefs')) return;
    injectStyle();
    var note = document.createElement('p');
    note.className = 'analytics-note';
    note.textContent = 'A quiet count of readings is kept with Google Analytics. Advertising storage remains off.';
    var prefs = document.createElement('button');
    prefs.type = 'button';
    prefs.className = 'analytics-prefs';
    prefs.textContent = 'Analytics preferences';
    prefs.addEventListener('click', showNotice);
    host.appendChild(note);
    host.appendChild(prefs);
  }

  function bindEvents() {
    document.addEventListener('click', function (event) {
      var share = event.target.closest('.circulate [data-net]');
      if (share && isSpecimenPage()) {
        track('share_click', { method: share.getAttribute('data-net') });
        return;
      }

      var link = event.target.closest('a[href]');
      if (!link) return;
      var href = link.getAttribute('href') || '';

      if (/^mailto:/i.test(href) || /^mailto:/i.test(link.href || '')) {
        track('contact_click');
        return;
      }

      if (href.indexOf('app.intercognix.com') !== -1) {
        track('cta_click', { cta_name: cleanText(link.textContent) });
        return;
      }

      var label = cleanText(link.textContent);
      if (/consult the (?:complete )?catalogue/i.test(label) || /consult the complete intercognix catalogue/i.test(label)) {
        track('cta_click', { cta_name: label });
      }

      var entry = link.closest('a.specimen-entry, a.cat-row');
      if (entry) {
        var id = specimenId(entry.getAttribute('href'));
        if (id) track('specimen_open', { specimen_id: id });
      }
    });

    var chapters = document.querySelector('.chapters');
    if (chapters) {
      chapters.addEventListener('click', function (event) {
        var button = event.target.closest('button[data-t]');
        if (!button) return;
        var label = cleanText(button.textContent).replace(/^\d+:\d+\s*/, '');
        track('chapter_click', { chapter_name: label || cleanText(button.textContent) });
      });
    }

    var video = document.getElementById('overviewVideo');
    if (video) {
      var marks = { 25: false, 50: false, 75: false, 100: false };
      video.addEventListener('play', function () {
        track('video_play');
      });
      function markProgress() {
        if (!video.duration || !isFinite(video.duration)) return;
        var pct = (video.currentTime / video.duration) * 100;
        [25, 50, 75, 100].forEach(function (mark) {
          if (!marks[mark] && pct + 0.15 >= mark) {
            marks[mark] = true;
            track('video_progress', { video_progress_pct: mark });
          }
        });
      }
      video.addEventListener('timeupdate', markProgress);
      video.addEventListener('ended', function () {
        if (!marks[100]) {
          marks[100] = true;
          track('video_progress', { video_progress_pct: 100 });
        }
      });
    }
  }

  function ready() {
    mountFooter();
    bindEvents();
    if (!stored && needsNotice) showNotice();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready);
  else ready();
})();
