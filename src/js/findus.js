/* Find Us and the footer, live: a real Google map on request, a delivery-distance check by
   postcode or location, live open/closed status and highlighted hours, and a footer that
   shows the time and sky in Shoreham right now. */
(function () {
  'use strict';
  const ICT = window.ICT = window.ICT || {};
  const $ = s => document.querySelector(s);
  const visit = $('#visit'); if (!visit) return;
  const inClaude = !!(window.claude && window.claude.use);
  const PLACE = 'Indian Cottage Tandoori, 74-76 High Street, Shoreham-by-Sea BN43 5DB';
  const mapBox = visit.querySelector('.map'), info = visit.querySelector('.vinfo');

  /* map: a route draws itself to the door; a real Google map loads on request */
  const svg = mapBox.querySelector('svg');
  svg.insertAdjacentHTML('beforeend', '<path class="route" d="M-10 390 C120 370 160 300 230 280 S290 250 300 238" fill="none" stroke="#e0a06a" stroke-width="3" stroke-linecap="round" stroke-dasharray="6 9"/>');
  const ctl = document.createElement('div'); ctl.className = 'map-ctl';
  ctl.innerHTML = inClaude ? '<p class="fine">The live Google map appears on the published website.</p>' : '<button class="btn s glow" id="mapLoad">SHOW LIVE MAP</button>';
  mapBox.appendChild(ctl);
  const ml = $('#mapLoad');
  if (ml) ml.onclick = () => {
    const f = document.createElement('iframe'); f.title = 'Google map of ' + PLACE; f.loading = 'lazy'; f.referrerPolicy = 'no-referrer-when-downgrade';
    f.src = 'https://www.google.com/maps?q=' + encodeURIComponent(PLACE) + '&output=embed';
    f.className = 'gmap'; mapBox.insertBefore(f, svg); svg.style.visibility = 'hidden'; ctl.remove();
  };

  /* delivery check by postcode (postcodes.io) or by the visitor's location */
  info.insertAdjacentHTML('beforeend', `<form class="dcheck" id="dCheck" novalidate><label for="dPc">Do we deliver to you?</label>
    <div class="dc-row"><input id="dPc" placeholder="Your postcode, e.g. BN43 5DB" autocomplete="postal-code"><button class="btn p glow">CHECK</button></div>
    <button type="button" class="dc-loc" id="dLoc">or use my location</button><p class="dc-out" id="dOut" aria-live="polite"></p><p class="fine">Postcodes are looked up with the free postcodes.io service and not stored.</p></form>`);
  const out = $('#dOut');
  let home = null;
  const rad = d => d * Math.PI / 180, miles = (a, b) => { const R = 3958.8, x = rad(b.lat - a.lat), y = rad(b.lon - a.lon), h = Math.sin(x / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(y / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
  const pc = async code => { const r = await fetch('https://api.postcodes.io/postcodes/' + encodeURIComponent(code.replace(/\s+/g, ''))); if (!r.ok) throw new Error(r.status === 404 ? 'notfound' : 'fail'); const j = await r.json(); return { lat: j.result.latitude, lon: j.result.longitude }; };
  async function homeAt() { if (!home) home = await pc('BN43 5DB'); return home; }
  function answer(m) {
    const s = ICT.settings || {}, d = s.delivery || { radius: 3, min: 15, on: true }, c = s.collection || {};
    const a = m < .1 ? 'You’re right here!' : `You’re about ${m.toFixed(1)} miles away as the crow flies.`;
    const ok = d.on && m <= d.radius;
    out.className = 'dc-out ' + (ok ? 'yes' : 'no');
    out.textContent = ok ? `${a} Good news: that’s inside our ${d.radius}-mile delivery area (minimum order £${(+d.min).toFixed(2)}).` : `${a} That looks outside our ${d.radius}-mile delivery area, but you can collect and save ${c.discountPct || 10}%. Call 01273 453379 if you’re close to the edge.`;
  }
  const fail = e => { out.className = 'dc-out no'; out.textContent = e && e.message === 'notfound' ? 'We couldn’t find that postcode. Please check it, or call us on 01273 453379.' : 'We couldn’t check that just now. Please call us on 01273 453379 and we’ll tell you.'; };
  $('#dCheck').onsubmit = async e => {
    e.preventDefault(); const v = $('#dPc').value.trim();
    if (!/^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i.test(v)) { out.className = 'dc-out no'; out.textContent = 'Please enter a full UK postcode, like BN43 5DB.'; return; }
    out.className = 'dc-out'; out.textContent = 'Checking…';
    try { const [a, b] = await Promise.all([homeAt(), pc(v)]); answer(miles(a, b)); } catch (err) { fail(err); }
  };
  $('#dLoc').onclick = () => {
    if (!navigator.geolocation) return fail();
    out.className = 'dc-out'; out.textContent = 'Finding you…';
    navigator.geolocation.getCurrentPosition(async p => { try { answer(miles(await homeAt(), { lat: p.coords.latitude, lon: p.coords.longitude })); } catch (err) { fail(err); } }, () => { out.className = 'dc-out no'; out.textContent = 'Location isn’t available. Try your postcode instead.'; }, { timeout: 8000, maximumAge: 600000 });
  };

  /* live status beside the heading, live hours, and a live footer */
  const h2 = info.querySelector('h2'); const pill = document.createElement('p'); pill.className = 'live visit-live'; pill.innerHTML = '<i></i><span></span>'; h2.after(pill);
  const foot = document.querySelector('.foot .fgrid');
  foot.insertAdjacentHTML('afterbegin', '<div class="foot-live" aria-live="off"><span class="fl-time"></span><span class="fl-sky"></span><a href="#top" class="btn s glow fl-top">BACK TO THE TOP</a></div>');
  function tick() {
    const src = $('#live'); if (src) { pill.className = 'live visit-live' + (src.classList.contains('on') ? ' on' : ''); pill.querySelector('span').textContent = src.querySelector('span').textContent; }
    const rows = document.querySelectorAll('#hours > div'); if (rows[0]) rows[0].classList.toggle('now', !!ICT.open); if (rows[1]) rows[1].classList.toggle('now', !!ICT.takeawayOpen);
    const now = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: 'numeric', minute: '2-digit', hour12: true, weekday: 'long' }).format(new Date());
    foot.querySelector('.fl-time').textContent = 'In Shoreham it’s ' + now.replace(' at', ',');
    const sky = (document.getElementById('final') || {}).dataset; foot.querySelector('.fl-sky').textContent = sky && sky.sky ? (sky.sky === 'night' ? 'Stars over the sea' : sky.sky === 'golden' ? 'Golden hour on the water' : 'Daylight on the water') : '';
  }
  tick(); setInterval(tick, 15000);
})();
