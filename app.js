/* Fineza Lakehouse guest guide — app v1 (Dec 2026)
 * Content comes from the Fineza Engine web API (Google Sheets behind it).
 * Everything is rendered with textContent; no HTML from the sheet is trusted. */
(function () {
  'use strict';

  var CONFIG = {
    api: 'https://script.google.com/macros/s/AKfycbxctS4v0g4lZGkSWjlUZrnp30RpDJJufkv4JY2_gCIJm8zoZl3mLuObWev8sliAIQvX/exec',                     // Fineza Engine web app URL (set at deployment)
    lat: 34.655, lon: -92.965,     // approximate, for the National Weather Service forecast
    tz: 'America/Chicago',
    airbnbMessages: 'https://www.airbnb.com/guest/messages'
  };
  var qs = new URLSearchParams(location.search);
  if (qs.get('data')) CONFIG.api = qs.get('data');      // local testing only

  var ICONS = {
    'before-arrive': 'M3 12h13 M12 7l5 5-5 5 M20 4v16',
    'arrival': 'M6 11h12v9H6z M8 11V8a4 4 0 0 1 8 0v3',
    'suite': 'M4 11l8-7 8 7 M6 10v10h12V10',
    'lake': 'M3 10c2-2 4-2 6 0s4 2 6 0 4-2 6 0 M3 16c2-2 4-2 6 0s4 2 6 0 4-2 6 0',
    'eat': 'M7 3v18 M4 3v5a3 3 0 0 0 6 0V3 M17 21V3c-2 1-3 4-3 8h3',
    'week': 'M4 6h16v14H4z M4 10h16 M8 3v5 M16 3v5',
    'explore': 'M12 3a9 9 0 1 0 0.01 0 M15 9l-2 5-4 1 2-5z',
    'essentials': 'M5 8h14l-1 12H6z M9 8V6a3 3 0 0 1 6 0v2',
    'village': 'M3 20h18 M5 20v-9l4-3 4 3v9 M13 20v-6l3-2 3 2v6',
    'safety': 'M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z M9 12l2 2 4-4',
    'departure': 'M14 4h5v16h-5 M10 8l-4 4 4 4 M6 12h9'
  };

  var state = { data: null, guest: loadGuest(), weather: null, alerts: [], dining: { f: 'all', zone: 'all' } };

  // ---------- tiny DOM helpers ----------
  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'text') n.textContent = attrs[k];
      else if (k === 'on') Object.keys(attrs.on).forEach(function (ev) { n.addEventListener(ev, attrs.on[ev]); });
      else if (attrs[k] !== undefined && attrs[k] !== null && attrs[k] !== false) n.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return n;
  }
  function icon(d, size) {
    var ns = 'http://www.w3.org/2000/svg';
    var s = document.createElementNS(ns, 'svg');
    s.setAttribute('width', size || 22); s.setAttribute('height', size || 22); s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '1.7');
    s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.setAttribute('aria-hidden', 'true');
    var p = document.createElementNS(ns, 'path'); p.setAttribute('d', d); s.appendChild(p);
    return s;
  }
  var CLOCK = 'M12 3a9 9 0 1 0 0.01 0 M12 7v5l3 2';
  var WARN = 'M12 3l10 18H2z M12 10v5 M12 18v.01';

  // Text from the sheet: blank line = new paragraph, "- " = bullet, URLs become links.
  function richText(text) {
    var frag = document.createDocumentFragment();
    String(text || '').replace(/\r/g, '').split(/\n\s*\n/).forEach(function (block) {
      var lines = block.split('\n').filter(function (l) { return l.trim() !== ''; });
      if (!lines.length) return;
      var para = null, list = null;
      lines.forEach(function (line) {
        var m = line.match(/^\s*[-•]\s+(.*)$/);
        if (m) {
          if (!list) { list = el('ul'); frag.appendChild(list); para = null; }
          list.appendChild(linkify(el('li'), m[1]));
        } else {
          list = null;
          if (!para) { para = el('p'); frag.appendChild(para); } else para.appendChild(el('br'));
          linkify(para, line.trim());
        }
      });
    });
    return frag;
  }
  // Web links become buttons; phone numbers (501-622-1000, 1-800-222-1222) and 911 become tap-to-call.
  function linkify(node, text) {
    var re = /(https?:\/\/[^\s)]+)|(\b(?:1-)?\d{3}-\d{3}-\d{4}\b)|(\b911\b)/g, last = 0, m;
    while ((m = re.exec(text))) {
      if (m[1]) {
        var url = m[1].replace(/[.,;]+$/, '');
        if (m.index > last) node.appendChild(document.createTextNode(text.slice(last, m.index)));
        node.appendChild(el('a', { href: url, target: '_blank', rel: 'noopener', text: linkLabel(url) }));
        last = m.index + url.length;
      } else {
        var num = m[2] || m[3];
        if (m.index > last) node.appendChild(document.createTextNode(text.slice(last, m.index)));
        node.appendChild(el('a', { class: 'tel', href: 'tel:' + num.replace(/\D/g, ''), text: num }));
        last = m.index + num.length;
      }
      re.lastIndex = last;
    }
    if (last < text.length) node.appendChild(document.createTextNode(text.slice(last)));
    return node;
  }

  function linkLabel(url) {
    if (/maps\.app\.goo\.gl|google\.[a-z.]+\/maps/i.test(url)) return 'Open in Google Maps';
    if (/forms\.gle|docs\.google\.com\/forms/i.test(url)) return 'Open the form';
    try { return new URL(url).hostname.replace(/^www\./, ''); } catch (e) { return url; }
  }

  // ---------- time (always Hot Springs Village time) ----------
  function nowLocal() {
    var parts = {};
    new Intl.DateTimeFormat('en-US', { timeZone: CONFIG.tz, weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
      .formatToParts(new Date()).forEach(function (p) { parts[p.type] = p.value; });
    var h = Number(parts.hour) % 24;
    return { day: parts.weekday.toLowerCase().slice(0, 3), mins: h * 60 + Number(parts.minute),
             iso: parts.year + '-' + parts.month + '-' + parts.day, weekday: parts.weekday };
  }
  var DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  var DAYNAMES = { sun: 'Sunday', mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday' };
  function toMins(t) { var a = String(t).split(':'); return Number(a[0]) * 60 + Number(a[1] || 0); }
  function fmtTime(m) { m = ((m % 1440) + 1440) % 1440; var h = Math.floor(m / 60), mm = m % 60; var ap = h < 12 ? 'am' : 'pm'; h = h % 12 || 12; return h + (mm ? ':' + (mm < 10 ? '0' : '') + mm : '') + ' ' + ap; }
  function prevDay(d) { return DAYS[(DAYS.indexOf(d) + 6) % 7]; }
  function openNow(hours, n) {
    if (!hours) return null;
    var today = hours[n.day] || [], y = hours[prevDay(n.day)] || [];
    for (var i = 0; i < today.length; i++) {
      var o = toMins(today[i][0]), c = toMins(today[i][1]);
      if (c <= o ? n.mins >= o : (n.mins >= o && n.mins < c)) return { open: true, closes: c };
    }
    for (var j = 0; j < y.length; j++) {
      var o2 = toMins(y[j][0]), c2 = toMins(y[j][1]);
      if (c2 <= o2 && n.mins < c2) return { open: true, closes: c2 };
    }
    var next = today.map(function (iv) { return toMins(iv[0]); }).filter(function (o) { return o > n.mins; }).sort(function (a, b) { return a - b; })[0];
    return { open: false, opensAt: next };
  }
  function openTonight(hours, n) {
    if (!hours) return false;
    return (hours[n.day] || []).some(function (iv) {
      var o = toMins(iv[0]), c = toMins(iv[1]);
      return o < 20 * 60 && (c <= o || c >= 18 * 60);
    });
  }
  function hoursToday(hours, n) {
    if (!hours) return '';
    var iv = hours[n.day] || [];
    if (!iv.length) return 'Closed today';
    return 'Today ' + iv.map(function (x) { return fmtTime(toMins(x[0])) + '–' + fmtTime(toMins(x[1])); }).join(', ');
  }
  function prettyDate(iso, withDay) {
    var d = new Date(iso + 'T12:00:00');
    return d.toLocaleDateString('en-US', withDay ? { weekday: 'short', month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric' });
  }

  // ---------- guest code ----------
  function loadGuest() {
    try {
      var g = JSON.parse(localStorage.getItem('fg_guest') || 'null');
      if (!g || !g.checkout) return null;
      var exp = new Date(g.checkout + 'T23:59:59'); exp.setDate(exp.getDate() + 1);
      if (new Date() > exp) { localStorage.removeItem('fg_guest'); return null; }
      return g;
    } catch (e) { return null; }
  }
  function saveGuest(g) { try { localStorage.setItem('fg_guest', JSON.stringify(g)); } catch (e) { /* private mode */ } }

  var dlg = document.getElementById('unlock');
  function openUnlock() {
    document.getElementById('unlock-err').textContent = '';
    document.getElementById('code').value = '';
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    setTimeout(function () { document.getElementById('code').focus(); }, 50);
  }
  document.getElementById('unlock-cancel').addEventListener('click', function () { dlg.close(); });
  document.getElementById('unlock-form').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var code = document.getElementById('code').value.trim();
    var err = document.getElementById('unlock-err');
    if (!/^\d{4}$/.test(code)) { err.textContent = 'Please enter 4 digits.'; return; }
    if (!CONFIG.api || /\.json$/.test(CONFIG.api)) { err.textContent = 'Guest codes are not switched on yet.'; return; }
    var btn = document.getElementById('unlock-go'); btn.disabled = true; btn.textContent = 'Checking…';
    fetch(CONFIG.api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'unlock', code: code }) })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (!res.ok) { err.textContent = res.message || "That code didn't work."; return; }
        state.guest = { code: code, firstName: res.firstName, checkin: res.checkin, checkout: res.checkout, nights: res.nights, content: res.content };
        saveGuest(state.guest);
        dlg.close();
        route();
      })
      .catch(function () { err.textContent = "Couldn't connect. Check your signal and try again."; })
      .then(function () { btn.disabled = false; btn.textContent = 'Unlock'; });
  });

  // ---------- data ----------
  function load() {
    var cached = null;
    try { cached = JSON.parse(localStorage.getItem('fg_data') || 'null'); } catch (e) { cached = null; }
    if (cached) { state.data = cached; route(); }
    if (!CONFIG.api) { if (!cached) showError(); return; }
    fetch(CONFIG.api, { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) { state.data = d; try { localStorage.setItem('fg_data', JSON.stringify(d)); } catch (e) { /* full */ } route(); })
      .catch(function () { if (!state.data) showError(); });
    loadWeather();
  }
  function showError() {
    var m = document.getElementById('main'); m.textContent = '';
    m.appendChild(el('div', { class: 'card' }, [
      el('h2', { class: 'sec', text: "We couldn't load the guide" }),
      el('p', { text: 'Please check your connection and reload the page. For anything urgent, message us in the Airbnb app. In an emergency, call 911 and say "Hot Springs Village, 29 Fineza Way."' })
    ]));
  }
  function loadWeather() {
    fetch('https://api.weather.gov/points/' + CONFIG.lat + ',' + CONFIG.lon)
      .then(function (r) { return r.json(); })
      .then(function (p) { return fetch(p.properties.forecast); })
      .then(function (r) { return r.json(); })
      .then(function (f) { state.weather = f.properties.periods || []; refreshWeather(); })
      .catch(function () { /* weather is optional */ });
    fetch('https://api.weather.gov/alerts/active?point=' + CONFIG.lat + ',' + CONFIG.lon)
      .then(function (r) { return r.json(); })
      .then(function (a) { state.alerts = (a.features || []).map(function (x) { return x.properties; }); refreshWeather(); })
      .catch(function () { /* optional */ });
  }
  function refreshWeather() { if (!location.hash || location.hash === '#/' || /#\/s\/week/.test(location.hash)) route(); }

  // ---------- routing ----------
  window.addEventListener('hashchange', route);
  function route() {
    if (!state.data) return;
    var h = location.hash || '#/';
    var m = h.match(/^#\/s\/([a-z-]+)(?:\?f=([a-z]+))?/);
    document.querySelector('.page').classList.toggle('inner', !!m);
    var main = document.getElementById('main'); main.textContent = '';
    if (m) renderSection(main, m[1], m[2]); else renderHome(main);
    renderFoot();
    if (m) { window.scrollTo(0, 0); main.focus({ preventScroll: true }); }
  }

  function section(id) { return (state.data.sections || []).filter(function (s) { return s.id === id; })[0]; }

  // ---------- home ----------
  function renderHome(main) {
    var n = nowLocal(), g = state.guest;
    var top = el('div', { class: 'welcome-top' }, [
      el('div', null, [
        el('h2', { text: g && g.firstName ? 'Welcome, ' + g.firstName : 'Welcome' }),
        g ? el('div', { class: 'dates', text: prettyDate(g.checkin, true) + ' – ' + prettyDate(g.checkout, true) + ' · ' + g.nights + (g.nights === 1 ? ' night' : ' nights') })
          : el('div', { class: 'dates', text: "We're so glad you're here." })
      ]),
      weatherChip()
    ]);
    var chips = el('div', { class: 'chips' }, [
      g ? el('a', { class: 'chip', href: '#/s/arrival', text: 'Wi-Fi & entry' })
        : el('button', { class: 'chip', type: 'button', text: 'Enter guest code', on: { click: openUnlock } }),
      el('a', { class: 'chip soft', href: '#/s/eat?f=tonight', text: 'Open for dinner tonight' })
    ]);
    main.appendChild(el('section', { class: 'card welcome', 'aria-label': 'Welcome' }, [top, chips]));

    notices(n).forEach(function (x) { main.appendChild(x); });

    main.appendChild(el('h2', { class: 'sec', text: 'Your guidebook' }));
    var nav = el('nav', { class: 'tiles', 'aria-label': 'Guidebook sections' });
    (state.data.sections || []).forEach(function (s) {
      var locked = s.visibility === 'Guest code' && !g;
      nav.appendChild(el('a', { class: 'tile', href: '#/s/' + s.id }, [
        el('span', { class: 'ic' }, [icon(ICONS[s.id] || ICONS.suite)]),
        el('span', { text: s.title }),
        locked ? el('span', { class: 'lock', title: 'Guest code needed' }, [icon(ICONS.arrival, 16)]) : null
      ]));
    });
    main.appendChild(nav);
  }

  function weatherChip() {
    var w = state.weather && state.weather[0];
    if (!w) return null;
    var short = String(w.shortForecast || '').split(' then ')[0];
    return el('div', { class: 'wx', 'aria-label': 'Weather now' }, [
      el('div', { class: 't', text: w.temperature + '°' }),
      el('div', { class: 'c', text: short.length > 22 ? short.slice(0, 21) + '…' : short })
    ]);
  }

  function notice(text, isAlert, strong) {
    return el('aside', { class: 'notice' + (isAlert ? ' alert' : '') }, [
      icon(isAlert ? WARN : CLOCK, 20),
      el('span', null, [strong ? el('strong', { text: strong + ' ' }) : null, text])
    ]);
  }
  function notices(n) {
    var out = [], g = state.guest, b = state.data.burnBan || {};
    if (b.status === 'IN EFFECT') out.push(notice('Please don’t light the fire pit until the ban is lifted.', true, 'Burn ban in effect.'));
    (state.alerts || []).slice(0, 2).forEach(function (a) { out.push(notice(a.headline || a.event, true, 'Weather alert:')); });
    if (g && g.checkout === n.iso) out.push(notice('Checkout is by 11:00 am today. The checklist is under Departure.', false));
    else if (g && g.checkin === n.iso && n.mins >= 19 * 60) out.push(notice('Arriving after 10 pm? Only the West Gate (Hwy 7) admits visitors then.', false));
    if (['sun', 'mon', 'tue', 'wed', 'thu'].indexOf(n.day) !== -1 && n.mins < 19 * 60) {
      out.push(notice('many Village kitchens close by 7 pm. Plan dinner early.', false, DAYNAMES[n.day] + ' night:'));
    }
    return out;
  }

  // ---------- section pages ----------
  function renderSection(main, id, filter) {
    var s = section(id);
    if (!s) { location.hash = '#/'; return; }
    var g = state.guest;
    main.appendChild(el('a', { class: 'back', href: '#/' }, ['‹ All sections']));
    main.appendChild(el('div', { class: 'sec-head' }, [el('span', { class: 'ic' }, [icon(ICONS[id] || ICONS.suite, 24)]), el('h1', { text: s.title })]));
    if (s.intro) main.appendChild(el('p', { class: 'intro', text: s.intro }));

    var rows = (state.data.content || []).filter(function (c) { return c.section === id; });
    var guestRows = g && g.content ? g.content.filter(function (c) { return c.section === id; }) : [];
    var list = el('div', { class: 'entries' });
    var lockedShown = false;
    rows.forEach(function (c) {
      if (c.locked) {
        var gr = guestRows.filter(function (x) { return x.heading === c.heading; })[0];
        if (gr) list.appendChild(entry(gr.heading, gr.text));
        else if (!lockedShown) { list.appendChild(lockedCard()); lockedShown = true; }
      } else list.appendChild(entry(c.heading, c.text));
    });
    main.appendChild(list);

    if (id === 'eat') renderDining(main, filter);
    if (id === 'week') renderWeek(main);
    if (id === 'departure') renderDeparture(main);
    renderPicks(main, id);
  }
  function entry(h, t) { return el('article', { class: 'card entry' }, [linkify(el('h3'), String(h || '')), richText(t)]); }
  function lockedCard() {
    return el('div', { class: 'card locked-card' }, [
      el('h3', { text: 'For current guests' }),
      el('p', { text: 'Enter your guest code to see the entry steps, Wi-Fi and Village security registration. Your code is the last 4 digits of the phone number on your Airbnb reservation.' }),
      el('button', { class: 'btn', type: 'button', text: 'Enter guest code', on: { click: openUnlock } })
    ]);
  }

  function renderPicks(main, id) {
    var picks = (state.data.picks || []).filter(function (p) { return p.section === id; });
    var groups = [];
    picks.forEach(function (p) { if (groups.indexOf(p.group) === -1) groups.push(p.group); });
    groups.forEach(function (gname) {
      main.appendChild(el('h2', { class: 'group-title', text: gname }));
      var wrap = el('div', { class: 'entries' });
      picks.filter(function (p) { return p.group === gname; }).forEach(function (p) {
        wrap.appendChild(el('article', { class: 'card place' }, [
          el('div', { class: 'place-top' }, [el('h3', { text: p.name }), p.area ? el('span', { class: 'meta', text: p.area }) : null]),
          p.description ? el('div', null, [richText(p.description)]) : null,
          el('div', { class: 'actions' }, [el('a', { href: mapsUrl(p.name + (p.area && p.area !== 'Village' ? ', Arkansas' : ', Hot Springs Village AR')), target: '_blank', rel: 'noopener', text: 'Directions' })])
        ]));
      });
      main.appendChild(wrap);
    });
  }
  function mapsUrl(q, placeId) {
    return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q) + (placeId ? '&query_place_id=' + encodeURIComponent(placeId) : '');
  }

  // ---------- dining ----------
  function renderDining(main, filter) {
    var n = nowLocal(), st = state.dining;
    if (filter) st.f = filter;
    var filters = el('div', { class: 'filters', role: 'group', 'aria-label': 'Filter restaurants' });
    [['all', 'All'], ['now', 'Open now'], ['tonight', 'Open tonight'], ['picks', 'Our favorites']].forEach(function (f) {
      filters.appendChild(el('button', { class: 'chip soft', type: 'button', 'aria-pressed': st.f === f[0] ? 'true' : 'false', text: f[1],
        on: { click: function () { st.f = f[0]; history.replaceState(null, '', '#/s/eat'); route(); } } }));
    });
    [['all', 'Everywhere'], ['in', 'Inside the gates'], ['out', 'Just outside']].forEach(function (z) {
      filters.appendChild(el('button', { class: 'chip soft', type: 'button', 'aria-pressed': st.zone === z[0] ? 'true' : 'false', text: z[1],
        on: { click: function () { st.zone = z[0]; route(); } } }));
    });
    main.appendChild(filters);

    var list = (state.data.dining || []).map(function (r) { r._now = openNow(r.hours, n); return r; }).filter(function (r) {
      if (st.zone === 'in' && !/inside/i.test(r.zone)) return false;
      if (st.zone === 'out' && /inside/i.test(r.zone)) return false;
      if (st.f === 'now') return r._now && r._now.open;
      if (st.f === 'tonight') return openTonight(r.hours, n);
      if (st.f === 'picks') return r.pick;
      return true;
    }).sort(function (a, b) {
      var ao = a._now && a._now.open ? 0 : 1, bo = b._now && b._now.open ? 0 : 1;
      if (st.f !== 'all' && ao !== bo) return ao - bo;
      if (a.pick !== b.pick) return a.pick ? -1 : 1;
      return String(a.name).localeCompare(String(b.name));
    });

    var wrap = el('div', { class: 'entries' });
    if (!list.length) wrap.appendChild(el('p', { class: 'empty', text: 'Nothing matches right now. Try another filter.' }));
    list.forEach(function (r) { wrap.appendChild(restaurantCard(r, n)); });
    main.appendChild(wrap);
  }
  function restaurantCard(r, n) {
    var badges = el('div', { class: 'badges' });
    if (r.pick) badges.appendChild(el('span', { class: 'badge star', text: '★ Our favorite' }));
    if (r.status === 'Renovating') badges.appendChild(el('span', { class: 'badge closed', text: 'Temporarily closed' }));
    else if (r.status === 'Verify') badges.appendChild(el('span', { class: 'badge', text: 'Hours unconfirmed' }));
    else if (r._now) {
      if (r._now.open) badges.appendChild(el('span', { class: 'badge open', text: 'Open now · until ' + fmtTime(r._now.closes) }));
      else badges.appendChild(el('span', { class: 'badge closed', text: r._now.opensAt !== undefined ? 'Opens ' + fmtTime(r._now.opensAt) : 'Closed now' }));
    }
    var meta = [r.cuisine, r.price, r.alcohol === 'Y' ? 'Alcohol served' : ''].filter(Boolean).join(' · ');
    var acts = el('div', { class: 'actions' });
    if (r.phone) acts.appendChild(el('a', { href: 'tel:' + String(r.phone).replace(/[^\d+]/g, ''), text: 'Call' }));
    acts.appendChild(el('a', { href: mapsUrl(r.name + ' ' + (r.address || ''), r.placeId), target: '_blank', rel: 'noopener', text: 'Directions' }));
    if (/^https?:\/\//.test(r.website)) acts.appendChild(el('a', { href: r.website, target: '_blank', rel: 'noopener', text: 'Website' }));
    return el('article', { class: 'card place' }, [
      el('div', { class: 'place-top' }, [el('h3', { text: r.name }), el('span', { class: 'meta', text: /inside/i.test(r.zone) ? 'In the Village' : r.zone || '' })]),
      badges,
      meta ? el('div', { class: 'meta', text: meta }) : null,
      el('div', { class: 'meta', text: hoursToday(r.hours, n) || r.hoursSummary || '' }),
      r.hostNote ? el('div', { class: 'host-note', text: '“' + r.hostNote + '”' }) : null,
      r.notes ? el('div', { class: 'meta', text: r.notes }) : null,
      acts
    ]);
  }

  // ---------- this week ----------
  function renderWeek(main) {
    var L = state.data.links || {};
    var btns = el('div', { class: 'chips' });
    if (L.aboutTown) btns.appendChild(el('a', { class: 'chip', href: L.aboutTown, target: '_blank', rel: 'noopener', text: "This week's About Town" }));
    if (L.tickets) btns.appendChild(el('a', { class: 'chip soft', href: L.tickets, target: '_blank', rel: 'noopener', text: 'Event tickets' }));
    if (btns.childNodes.length) main.appendChild(el('div', { class: 'card', style: 'margin-top:12px' }, [btns]));
    var w = state.weather;
    main.appendChild(el('h2', { class: 'group-title', text: 'Forecast' }));
    if (!w) { main.appendChild(el('p', { class: 'empty', text: 'Forecast unavailable right now.' })); return; }
    var grid = el('div', { class: 'forecast' });
    w.slice(0, 8).forEach(function (p) {
      grid.appendChild(el('div', { class: 'fday' }, [el('b', { text: p.name }), p.temperature + '° · ' + p.shortForecast]));
    });
    main.appendChild(grid);
    main.appendChild(el('p', { class: 'meta', text: 'Forecast: National Weather Service.' }));
  }

  // ---------- departure ----------
  function renderDeparture(main) {
    var key = 'fg_checks_' + (state.guest ? state.guest.checkin : 'x');
    var done = {};
    try { done = JSON.parse(localStorage.getItem(key) || '{}'); } catch (e) { done = {}; }
    var card = el('div', { class: 'card', style: 'margin-top:12px' }, [el('h3', { text: 'Before you go', style: 'margin:0 0 6px;color:#1f4e6b' })]);
    (state.data.checklist || []).forEach(function (c, i) {
      var id = 'chk' + i;
      var box = el('input', { type: 'checkbox', id: id, on: { change: function () { done[c.item] = box.checked; try { localStorage.setItem(key, JSON.stringify(done)); } catch (e) { /* ok */ } } } });
      box.checked = !!done[c.item];
      card.appendChild(el('div', { class: 'check' }, [box, el('label', { for: id, text: c.item })]));
    });
    main.appendChild(card);
    main.appendChild(el('div', { class: 'chips', style: 'margin-top:14px' }, [
      el('a', { class: 'chip', href: CONFIG.airbnbMessages, target: '_blank', rel: 'noopener', text: "We've left: message us in Airbnb" })
    ]));
  }

  // ---------- footer ----------
  function renderFoot() {
    var f = document.getElementById('foot'); f.textContent = '';
    var gen = state.data && state.data.generated ? new Date(state.data.generated) : null;
    f.appendChild(el('span', { text: gen ? 'Updated ' + gen.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '' }));
    f.appendChild(el('span', { text: 'Questions? Message us in the Airbnb app.' }));
  }

  load();
})();
