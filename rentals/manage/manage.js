(function () {
  'use strict';
  var R = window.Rental, $ = function (id) { return document.getElementById(id); };
  var state = R.load(), start = null, end = null, undo = null, timer;
  var now = R.today(), opening = R.seasonYear() + '-06-01';
  var first = { y: +now.slice(0, 4), m: +now.slice(5, 7) };
  var view = opening > now ? { y: +opening.slice(0, 4), m: 6 } : first;
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
  function find(id) { return state.bookings.filter(function (b) { return b.id === id; })[0]; }

  function toast(msg, before) {
    undo = before || null; $('toastMsg').textContent = msg; $('undo').hidden = !before; $('toast').hidden = false;
    clearTimeout(timer); timer = setTimeout(function () { $('toast').hidden = true; }, 9000);
  }
  function change(msg, fn) {
    state = R.load(); var before = JSON.stringify(state);
    if (fn() === false) return;
    R.save(state); toast(msg, before); draw();
  }
  $('undo').onclick = function () { if (undo) { R.save(JSON.parse(undo)); state = R.load(); undo = null; $('toast').hidden = true; draw(); } };

  /* ---------- requests and bookings ---------- */
  function details(b) {
    return '<p class="who"><strong>' + R.esc(b.name) + '</strong><span>' + plural(b.guests, 'guest') + ', ' + plural(b.quote.nights, 'night') + '</span></p>' +
      '<p class="when">' + R.esc(R.range(b.start, b.end)) + '</p>' + (b.note ? '<p class="note">' + R.esc(b.note) + '</p>' : '');
  }
  function more(b) {
    return '<details><summary>Price and contact</summary>' + R.quoteHTML(b.quote) + '<p>' + R.esc(b.email) + '<br>' + R.esc(b.phone) + '</p></details>';
  }
  function byDate(a, b) { return a.start < b.start ? -1 : 1; }

  function lists() {
    var p = state.bookings.filter(function (b) { return b.status === 'pending'; }).sort(byDate);
    var k = state.bookings.filter(function (b) { return b.status === 'booked' && b.end >= now; }).sort(byDate);
    $('count').textContent = p.length ? plural(p.length, 'request') + ' waiting for you' : 'Nothing waiting for you';
    $('requests').innerHTML = p.length ? p.map(function (b) {
      return '<article class="card pending" data-id="' + b.id + '">' + details(b) +
        '<p class="money"><b>' + R.money(b.quote.rent + b.quote.clean) + '</b> to you, plus <b>' + R.money(b.quote.tax) + '</b> tax to pass on</p>' +
        '<div class="acts"><button class="btn go" data-act="approve">Approve</button><button class="btn no" data-act="decline">Decline</button></div>' + more(b) + '</article>';
    }).join('') : '<p class="empty">New requests show up here with two buttons: Approve and Decline.</p>';
    $('booked').innerHTML = k.length ? k.map(function (b) {
      return '<article class="card booked" data-id="' + b.id + '">' + details(b) + more(b) + '<button class="link" data-act="cancel">Cancel this booking</button></article>';
    }).join('') : '<p class="empty">No upcoming bookings yet.</p>';
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b) return;
    var act = b.getAttribute('data-act'), id = b.closest('[data-id]').getAttribute('data-id'), bk = find(id), name = bk && bk.name;
    if (act === 'approve') change(name + ' is approved and the dates are now red.', function () {
      var x = find(id);
      if (!x || x.status !== 'pending') return false;
      var m = R.nightMap(state, id);
      for (var d = x.start; d < x.end; d = R.addDays(d, 1)) if (m[d]) { toast('Those dates overlap something else, so this was not approved.'); return false; }
      x.status = 'booked';
    });
    if (act === 'decline') change(name + ' was declined and the dates are green again.', function () { var x = find(id); if (!x || x.status !== 'pending') return false; x.status = 'declined'; });
    if (act === 'cancel') change('Booking cancelled. The dates are green again.', function () { var x = find(id); if (!x) return false; x.status = 'cancelled'; });
    if (act === 'unblock') change('Those dates are open again.', function () { state.blocks = state.blocks.filter(function (k) { return k.id !== id; }); });
  });

  /* ---------- calendar and blocking ---------- */
  function calendar() {
    var map = R.nightMap(state);
    R.drawCalendar($('cal'), view, { map: map, start: start, end: end, settings: state.settings, can: function (d, st) { return st !== 'past'; } });
    $('prev').disabled = view.y * 12 + view.m <= first.y * 12 + first.m;
    $('block').hidden = !start; $('clear').hidden = !start;
    $('block').textContent = end ? 'Block ' + R.fmt(start, { month: 'short', day: 'numeric' }) + ' to ' + R.fmt(end, { month: 'short', day: 'numeric' }) : 'Block this one night';
    $('blocks').innerHTML = state.blocks.filter(function (k) { return k.end > now; }).sort(byDate).map(function (k) {
      return '<li data-id="' + k.id + '"><span><b>' + R.esc(k.label) + '</b>' + R.esc(R.range(k.start, R.addDays(k.end, -1))) + '</span><button class="link" data-act="unblock">Open up</button></li>';
    }).join('');
  }
  $('cal').addEventListener('click', function (e) {
    var b = e.target.closest('[data-d]'); if (!b || b.getAttribute('aria-disabled')) return;
    var d = b.getAttribute('data-d'), hit = R.nightMap(state)[d];
    if (hit) {
      start = end = null;
      $('info').textContent = hit.status === 'blocked' ? 'Blocked: ' + hit.item.label + '. Open it up in the list below.' : hit.item.name + ', ' + R.range(hit.item.start, hit.item.end) + (hit.status === 'pending' ? '. Waiting for your answer.' : '. Booked.');
    } else if (!start || end || d <= start) { start = d; end = null; $('info').textContent = 'Tap the last night to block, or block just this one.'; }
    else if (R.isFree(R.nightMap(state), start, R.addDays(d, 1))) { end = d; $('info').textContent = R.fmt(start) + ' to ' + R.fmt(d) + ' selected.'; }
    else { start = d; end = null; $('info').textContent = 'There is a guest in between, so the selection moved to this night.'; }
    calendar();
  });
  $('block').onclick = function () {
    var a = start, b = R.addDays(end || start, 1);
    change('Dates blocked. Guests see them as booked.', function () {
      if (!R.isFree(R.nightMap(state), a, b)) { toast('Someone just asked for those dates. Answer that request first.'); return false; }
      state.blocks.push({ id: R.id(), start: a, end: b, label: 'Blocked by you' });
    });
    start = end = null; $('info').textContent = 'Tap green days to block them for family or repairs.'; calendar();
  };
  $('clear').onclick = function () { start = end = null; $('info').textContent = 'Tap green days to block them for family or repairs.'; calendar(); };
  $('prev').onclick = function () { view = R.step(view, -1); calendar(); };
  $('next').onclick = function () { view = R.step(view, 1); calendar(); };

  /* ---------- taxes ---------- */
  function taxes() {
    var rows = {}, sum = { base: 0, state: 0, town: 0, cape: 0, tax: 0 };
    state.bookings.filter(function (b) { return b.status === 'booked'; }).sort(byDate).forEach(function (b) {
      var k = b.start.slice(0, 7), r = rows[k] = rows[k] || { base: 0, state: 0, town: 0, cape: 0, tax: 0 };
      r.base += b.quote.rent + b.quote.clean; sum.base += b.quote.rent + b.quote.clean;
      ['state', 'town', 'cape', 'tax'].forEach(function (f) { r[f] += b.quote[f]; sum[f] += b.quote[f]; });
    });
    function tr(n, r, c) { return '<tr' + (c || '') + '><th scope="row">' + n + '</th><td data-l="Rent and cleaning">' + R.money(r.base) + '</td><td data-l="State">' + R.money(r.state) + '</td><td data-l="Mashpee">' + R.money(r.town) + '</td><td data-l="Cape fund">' + R.money(r.cape) + '</td><td data-l="Set aside"><b>' + R.money(r.tax) + '</b></td></tr>'; }
    $('taxRows').innerHTML = Object.keys(rows).map(function (k) { return tr(R.MONTHS[+k.slice(5) - 1] + ' ' + k.slice(0, 4), rows[k]); }).join('') + tr('Total', sum, ' class="sum"');
  }

  /* ---------- rates ---------- */
  function rates() {
    $('rateRows').innerHTML = state.settings.rates.map(function (r, i) {
      return '<tr><th scope="row">' + R.MONTHS[i] + '</th><td><span class="pre">$</span><input type="number" min="1" step="1" required inputmode="numeric" id="rate' + i + '" value="' + r.rate / 100 + '" aria-label="' + R.MONTHS[i] + ' nightly rate"></td><td><input type="number" min="1" max="31" step="1" required inputmode="numeric" id="min' + i + '" value="' + r.min + '" aria-label="' + R.MONTHS[i] + ' minimum nights"></td></tr>';
    }).join('');
    $('clean').value = state.settings.clean / 100; $('deposit').value = state.settings.deposit / 100;
    ['state', 'town', 'cape'].forEach(function (k) { $('t-' + k).value = state.settings.tax[k]; });
  }
  $('rates').addEventListener('submit', function (e) {
    e.preventDefault();
    change('Prices saved. Requests already in keep the price they were shown.', function () {
      state.settings.rates = state.settings.rates.map(function (r, i) { return { rate: Math.round($('rate' + i).value * 100), min: +$('min' + i).value }; });
      state.settings.clean = Math.round($('clean').value * 100); state.settings.deposit = Math.round($('deposit').value * 100);
      ['state', 'town', 'cape'].forEach(function (k) { state.settings.tax[k] = +$('t-' + k).value; });
    });
  });
  $('reset').onclick = function () { var before = JSON.stringify(R.load()); state = R.reset(); start = end = null; toast('The sample is back to how it started.', before); draw(); };

  function draw() { lists(); calendar(); taxes(); rates(); }
  function refresh() { state = R.load(); lists(); calendar(); taxes(); }
  window.addEventListener('storage', refresh);
  window.addEventListener('pageshow', refresh);
  draw();
})();
