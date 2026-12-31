/* Rental sample: shared data and rules for the guest and manager pages.
   Everything is saved in this browser only. A live version would swap
   load() and save() for a shared database. */
(function () {
  'use strict';
  var KEY = 'uncatena-rental-sample-v1';
  var DAY = 86400000;
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  /* ---------- dates (plain YYYY-MM-DD strings, no time zones) ---------- */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(y, m, d) { return y + '-' + pad(m) + '-' + pad(d); }
  function toUTC(s) { var p = s.split('-'); return Date.UTC(+p[0], p[1] - 1, +p[2]); }
  function addDays(s, n) { return new Date(toUTC(s) + n * DAY).toISOString().slice(0, 10); }
  function nightsBetween(a, b) { return Math.round((toUTC(b) - toUTC(a)) / DAY); }
  function today() { var d = new Date(); return iso(d.getFullYear(), d.getMonth() + 1, d.getDate()); }
  function fmt(s, opts) {
    return new Date(toUTC(s)).toLocaleDateString('en-US', Object.assign({ timeZone: 'UTC' }, opts || { weekday: 'short', month: 'short', day: 'numeric' }));
  }
  function range(a, b) { return fmt(a) + ' to ' + fmt(b) + ', ' + b.slice(0, 4); }
  function nightList(a, b) { var out = []; for (var d = a; d < b; d = addDays(d, 1)) out.push(d); return out; }
  function seasonYear() { var d = new Date(); return d.getMonth() >= 8 ? d.getFullYear() + 1 : d.getFullYear(); }

  /* ---------- money, kept in cents ---------- */
  function money(c) {
    return (c / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: c % 100 ? 2 : 0 });
  }

  function defaults() {
    var r = [350, 350, 350, 350, 395, 520, 660, 645, 470, 385, 350, 350];
    var m = [3, 3, 3, 3, 3, 4, 7, 7, 3, 3, 3, 3];
    return {
      rates: r.map(function (x, i) { return { rate: x * 100, min: m[i] }; }),
      clean: 25000, deposit: 50000, maxGuests: 6,
      tax: { state: 5.7, town: 6, cape: 2.75 }
    };
  }

  function quote(settings, a, b) {
    var byRate = {}, rent = 0;
    nightList(a, b).forEach(function (d) {
      var c = settings.rates[+d.slice(5, 7) - 1].rate;
      byRate[c] = (byRate[c] || 0) + 1; rent += c;
    });
    var n = nightsBetween(a, b), exempt = n > 31, base = rent + settings.clean;
    function t(p) { return exempt ? 0 : Math.round(base * p / 100); }
    var q = {
      nights: n, exempt: exempt, rent: rent, clean: settings.clean, deposit: settings.deposit,
      lines: Object.keys(byRate).map(function (c) { return { rate: +c, nights: byRate[c] }; }),
      pct: Object.assign({}, settings.tax),
      state: t(settings.tax.state), town: t(settings.tax.town), cape: t(settings.tax.cape)
    };
    q.tax = q.state + q.town + q.cape;
    q.total = base + q.tax;
    return q;
  }

  function seed() {
    var y = seasonYear(), s = { settings: defaults(), blocks: [], bookings: [] };
    s.blocks.push({ id: 'k1', start: y - 1 + '-12-01', end: y + '-05-01', label: 'Work on the house' });
    [
      ['Sample guest A', 4, '-05-28', '-05-31', 'booked', ''],
      ['Sample guest B', 5, '-06-19', '-06-26', 'booked', ''],
      ['Sample guest C', 6, '-07-03', '-07-10', 'booked', ''],
      ['Sample guest D', 4, '-07-17', '-07-24', 'pending', 'Two adults and two kids. Is there room for two cars?'],
      ['Sample guest E', 2, '-08-07', '-08-14', 'booked', ''],
      ['Sample guest F', 6, '-08-21', '-08-28', 'pending', 'Family reunion week, we are local to Massachusetts.']
    ].forEach(function (b, i) {
      s.bookings.push({
        id: 'b' + (i + 1), name: b[0], guests: b[1], start: y + b[2], end: y + b[3], status: b[4], note: b[5],
        email: 'guest@example.com', phone: '(555) 555-010' + i, quote: quote(s.settings, y + b[2], y + b[3])
      });
    });
    return s;
  }

  var memory = null; // used when a browser refuses storage
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) { if (memory) return memory; }
    var s = memory || seed(); save(s); return s;
  }
  function save(s) { memory = s; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* memory only */ } }
  function reset() { var s = seed(); save(s); return s; }

  /* ---------- availability ---------- */
  function nightMap(s, skipId) {
    var map = {};
    s.blocks.forEach(function (k) { nightList(k.start, k.end).forEach(function (d) { map[d] = { status: 'blocked', item: k }; }); });
    s.bookings.forEach(function (b) {
      if (b.id === skipId || (b.status !== 'pending' && b.status !== 'booked')) return;
      nightList(b.start, b.end).forEach(function (d) { map[d] = { status: b.status, item: b }; });
    });
    return map;
  }
  function isFree(map, a, b) {
    return a >= today() && b > a && nightList(a, b).every(function (d) { return !map[d]; });
  }

  /* ---------- calendar ---------- */
  var WORDS = { free: 'available', booked: 'booked', pending: 'pending approval', blocked: 'blocked', past: 'past' };
  function monthHTML(y, m, o) {
    var first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(), days = new Date(Date.UTC(y, m, 0)).getUTCDate(), t = today();
    var h = '<div class="cal-month"><h3>' + MONTHS[m - 1] + ' ' + y + '</h3><div class="cal-grid"><span class="dow">Su</span><span class="dow">Mo</span><span class="dow">Tu</span><span class="dow">We</span><span class="dow">Th</span><span class="dow">Fr</span><span class="dow">Sa</span>';
    for (var i = 0; i < first; i++) h += '<span></span>';
    for (var d = 1; d <= days; d++) {
      var s = iso(y, m, d), hit = o.map[s], st = s < t ? 'past' : hit ? hit.status : 'free';
      if (o.guest && st === 'blocked') st = 'booked';
      var sel = o.start && (s === o.start || (o.end && s >= o.start && s <= o.end));
      var can = o.can(s, st), rate = o.settings.rates[m - 1].rate;
      var word = WORDS[st] + (st === 'free' ? ', ' + money(rate) + ' a night' : '') + (can && st !== 'free' && o.guest ? ', can be your checkout day' : '');
      var sub = st === 'free' ? money(rate) : st === 'pending' ? 'Pending' : st === 'booked' ? 'Booked' : st === 'blocked' ? 'Blocked' : '';
      if (sel) sub = s === o.start ? 'In' : s === o.end ? 'Out' : sub;
      h += '<button type="button" class="day ' + st + (sel ? ' sel' : '') + (s === o.start || s === o.end ? ' edge' : '') + '" data-d="' + s + '"' +
        (can ? '' : ' aria-disabled="true"') + (sel ? ' aria-pressed="true"' : '') +
        ' aria-label="' + fmt(s, { weekday: 'long', month: 'long', day: 'numeric' }) + ', ' + word + '"><b>' + d + '</b><small>' + sub + '</small></button>';
    }
    return h + '</div></div>';
  }
  function step(v, n) { var x = v.y * 12 + v.m - 1 + n; return { y: Math.floor(x / 12), m: x % 12 + 1 }; }
  function drawCalendar(el, view, o) {
    var f = document.activeElement, keep = f && el.contains(f) ? f.getAttribute('data-d') : null, n = step(view, 1);
    el.innerHTML = monthHTML(view.y, view.m, o) + monthHTML(n.y, n.m, o);
    if (keep) { var again = el.querySelector('[data-d="' + keep + '"]'); if (again) again.focus({ preventScroll: true }); }
  }

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }

  function quoteHTML(q) {
    function row(a, b, c) { return '<div class="' + (c || '') + '"><dt>' + a + '</dt><dd>' + b + '</dd></div>'; }
    var h = q.lines.map(function (l) { return row(money(l.rate) + ' x ' + l.nights + (l.nights === 1 ? ' night' : ' nights'), money(l.rate * l.nights)); }).join('');
    h += row('Cleaning', money(q.clean));
    if (q.exempt) h += row('Occupancy tax (stay is over 31 nights)', money(0));
    else h += row('Massachusetts tax, ' + q.pct.state + '%', money(q.state)) + row('Mashpee tax, ' + q.pct.town + '%', money(q.town)) + row('Cape water fund, ' + q.pct.cape + '%', money(q.cape));
    h += row('Total', money(q.total), 'total');
    if (q.deposit) h += row('Refundable deposit, held separately and not taxed', money(q.deposit), 'dep');
    return '<dl class="quote">' + h + '</dl>';
  }

  window.Rental = {
    KEY: KEY, MONTHS: MONTHS, load: load, save: save, reset: reset, quote: quote, nightMap: nightMap, isFree: isFree,
    addDays: addDays, nightsBetween: nightsBetween, today: today, fmt: fmt, range: range, money: money, esc: esc,
    step: step, drawCalendar: drawCalendar, quoteHTML: quoteHTML, seasonYear: seasonYear,
    id: function () { return 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  };
})();
