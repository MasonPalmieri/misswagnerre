(function () {
  'use strict';
  var R = window.Rental, $ = function (id) { return document.getElementById(id); };
  var state = R.load(), start = null, end = null;
  var now = R.today(), opening = R.seasonYear() + '-06-01';
  var first = { y: +now.slice(0, 4), m: +now.slice(5, 7) };
  var view = opening > now ? { y: +opening.slice(0, 4), m: 6 } : first;

  /* ---------- calendar ---------- */
  function canPick(map, d, st) {
    if (st === 'past') return false;
    if (st === 'free') return true;
    return !!(start && !end && d > start && R.isFree(map, start, d)); // a taken night can still be a checkout day
  }
  function say(t, warn) { $('hint').textContent = t; $('hint').className = 'hint' + (warn ? ' warn' : ''); }
  function minFor(d) { return state.settings.rates[+d.slice(5, 7) - 1].min; }

  function draw() {
    var map = R.nightMap(state);
    R.drawCalendar($('cal'), view, { map: map, guest: true, start: start, end: end, settings: state.settings, can: function (d, st) { return canPick(map, d, st); } });
    $('prev').disabled = view.y * 12 + view.m <= first.y * 12 + first.m;
    var ready = start && end;
    $('clear').hidden = !start;
    $('summary').innerHTML = ready
      ? '<p class="stay">' + R.esc(R.range(start, end)) + '</p>' + R.quoteHTML(R.quote(state.settings, start, end))
      : '<p class="empty">' + (start ? 'Checking in ' + R.esc(R.fmt(start)) + '. Now pick your checkout day.' : 'Choose your check-in and checkout days to see the full price, taxes included.') + '</p>';
    $('form').hidden = !ready;
  }

  $('cal').addEventListener('click', function (e) {
    var b = e.target.closest('[data-d]'); if (!b) return;
    var d = b.getAttribute('data-d'), map = R.nightMap(state);
    if (b.getAttribute('aria-disabled')) {
      say(map[d] && map[d].status === 'pending' ? 'Someone has asked for that night. It opens up again if the manager declines.' : 'That night is not available.', true);
      return;
    }
    if (!start || end || d <= start) { start = d; end = null; say('Check-in ' + R.fmt(d) + '. ' + minFor(d) + ' night minimum. Now pick checkout.'); }
    else if (!R.isFree(map, start, d)) { start = d; end = null; say('Your stay would cross nights that are taken, so check-in moved to ' + R.fmt(d) + '.', true); }
    else if (R.nightsBetween(start, d) < minFor(start)) { say('Stays starting in ' + R.MONTHS[+start.slice(5, 7) - 1] + ' are at least ' + minFor(start) + ' nights. Pick a later checkout.', true); }
    else { end = d; say(R.nightsBetween(start, d) + ' nights selected. Nothing is booked until the manager approves.'); }
    draw();
    if (end && window.innerWidth <= 1000) document.querySelector('.panel').scrollIntoView(); // price sits below the calendar on phones
  });
  $('prev').onclick = function () { view = R.step(view, -1); draw(); };
  $('next').onclick = function () { view = R.step(view, 1); draw(); };
  $('clear').onclick = function () { start = end = null; say('Pick your check-in day.'); draw(); };

  /* ---------- request ---------- */
  $('sample').onclick = function () {
    $('name').value = 'Sample guest'; $('email').value = 'guest@example.com'; $('phone').value = '(555) 555-0123'; $('guests').value = '4';
  };
  $('form').addEventListener('submit', function (e) {
    e.preventDefault();
    state = R.load();
    if (!start || !end || !R.isFree(R.nightMap(state), start, end)) { start = end = null; draw(); say('Those dates were just taken. Please pick again.', true); return; }
    state.bookings.push({
      id: R.id(), mine: true, name: $('name').value.trim(), email: $('email').value.trim(), phone: $('phone').value.trim(),
      guests: +$('guests').value, note: $('note').value.trim(), start: start, end: end, status: 'pending', quote: R.quote(state.settings, start, end)
    });
    R.save(state); start = end = null; $('form').reset(); say('Request sent. Those nights now show as pending.'); draw(); mine();
    $('mine').focus({ preventScroll: true }); $('mine').scrollIntoView({ block: 'center' });
  });

  var TXT = {
    pending: ['Waiting for approval', 'Your dates are on hold while the manager looks at the request. You have not paid anything.'],
    booked: ['Approved', 'The dates are yours. In the live version this is when the agreement and payment link go out.'],
    declined: ['Not approved', 'Those dates did not work out, and they are open again on the calendar.'],
    cancelled: ['Cancelled', 'This stay was cancelled and the dates are open again.']
  };
  function mine() {
    var list = state.bookings.filter(function (b) { return b.mine; }).slice(-3).reverse();
    $('mine').hidden = !list.length;
    $('mine').innerHTML = '<h2>Your request' + (list.length > 1 ? 's' : '') + '</h2>' + list.map(function (b) {
      return '<div class="req ' + b.status + '"><span class="tag">' + TXT[b.status][0] + '</span><strong>' + R.esc(R.range(b.start, b.end)) + '</strong><span>' + b.guests + (b.guests === 1 ? ' guest, ' : ' guests, ') + R.money(b.quote.total) + '</span><p>' + TXT[b.status][1] + '</p>' +
        (b.status === 'pending' ? '<a class="btn small" href="manage/">Answer it as the manager</a>' : '') + '</div>';
    }).join('');
  }

  /* ---------- photos ---------- */
  var shots = [].slice.call(document.querySelectorAll('[data-shot]')), at = 0, box = $('box');
  function show(i) {
    at = (i + shots.length) % shots.length;
    $('boxImg').src = 'photos/' + shots[at].getAttribute('data-shot') + '.jpg';
    $('boxImg').alt = $('boxCap').textContent = shots[at].getAttribute('data-cap');
    $('boxNum').textContent = (at + 1) + ' of ' + shots.length;
  }
  shots.forEach(function (b, i) { b.onclick = function () { show(i); box.showModal(); }; });
  $('allPhotos').onclick = function () { show(0); box.showModal(); };
  $('boxPrev').onclick = function () { show(at - 1); };
  $('boxNext').onclick = function () { show(at + 1); };
  $('boxClose').onclick = function () { box.close(); };
  box.addEventListener('click', function (e) { if (e.target === box) box.close(); });
  box.addEventListener('keydown', function (e) { if (e.key === 'ArrowLeft') show(at - 1); if (e.key === 'ArrowRight') show(at + 1); });

  function refresh() {
    state = R.load();
    if (start && ((end && !R.isFree(R.nightMap(state), start, end)) || R.nightMap(state)[start])) { start = end = null; say('Those dates were just taken. Please pick again.', true); }
    var low = Math.min.apply(null, state.settings.rates.map(function (r) { return r.rate; }));
    $('from').textContent = 'From ' + R.money(low) + ' a night';
    draw(); mine();
  }
  window.addEventListener('storage', refresh);
  window.addEventListener('pageshow', refresh);
  refresh();
})();
