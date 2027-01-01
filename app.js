import { site, firebaseConfig, forceDemo } from './config.js';
import SCENES from './scenes.js';
import UPDATES from './trip-updates.js';

/* ---------- helpers ---------- */
class Raw { constructor(s) { this.s = s; } }
const esc = v => String(v ?? '').replace(/[&<>"']/g, ch => `&#${ch.charCodeAt(0)};`);
const put = v => v instanceof Raw ? v.s : Array.isArray(v) ? v.map(put).join('') : v === false || v == null ? '' : esc(v);
const html = (parts, ...vals) => new Raw(parts.reduce((out, p, i) => out + p + (i < vals.length ? put(vals[i]) : ''), ''));
const $ = s => document.querySelector(s);
const parse = d => new Date(`${d}T12:00:00`);
const num = n => Number(n).toLocaleString('en-GB');
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const fmt = (d, o) => new Intl.DateTimeFormat('en-GB', o).format(d);
const paras = s => String(s || '').split(/\n{2,}/).map(p => html`<p>${p}</p>`);

function dates(t) {
  if (!t.startDate) return t.status === 'past' ? 'Date to follow' : 'Date to be decided';
  const a = parse(t.startDate), b = parse(t.endDate || t.startDate);
  const full = { day: 'numeric', month: 'long', year: 'numeric' };
  if (+a === +b) return fmt(a, full);
  const sameYear = a.getFullYear() === b.getFullYear();
  const start = !sameYear ? full : a.getMonth() === b.getMonth() ? { day: 'numeric' } : { day: 'numeric', month: 'long' };
  return `${fmt(a, start)} to ${fmt(b, full)}`;
}
const days = t => t.startDate ? Math.round((parse(t.endDate || t.startDate) - parse(t.startDate)) / 864e5) + 1 : 0;
const yearOf = t => t.startDate ? +t.startDate.slice(0, 4) : +t.year || site.planYear;
const todayISO = () => fmt(new Date(), { year: 'numeric', month: '2-digit', day: '2-digit' }).split('/').reverse().join('-');

const GROUPS = {
  hike: { tab: 'Hiking', one: 'hike' },
  bike: { tab: 'Cycling', one: 'ride' },
};
const LEVEL = { '': 'Not set', easy: 'Easy', medium: 'Moderate', hard: 'Demanding' };

/* ---------- state ---------- */
let store, user = null, mine = [], trips = null, waiting = 0, shots = [], last = 'hike', installEvent = null, turn = 0;
const ui = { auth: 'signin', admin: 'requests', edit: null };
const isMember = g => mine.some(m => m.group === g && m.status === 'approved');
const loadTrips = async () => trips ??= await store.trips();

function toast(text) {
  const el = $('#toast');
  el.textContent = text; el.classList.add('on');
  clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 5000);
}
const ERR = {
  'auth/invalid-credential': 'That email and password do not match. Check both, or reset the password.',
  'auth/wrong-password': 'That email and password do not match. Check both, or reset the password.',
  'auth/user-not-found': 'There is no account with this email. Create one instead.',
  'auth/email-already-in-use': 'There is already an account with this email. Sign in instead.',
  'auth/weak-password': 'Choose a longer password.',
  'auth/too-many-requests': 'Too many attempts. Wait a few minutes and try again.',
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups for this site and try again.',
  'auth/operation-not-allowed': 'This sign-in method is switched off in the Firebase console.',
  'auth/unauthorized-domain': 'Add this web address under Authentication > Settings > Authorized domains in Firebase.',
  'auth/network-request-failed': 'No connection. Check your internet and try again.',
  'permission-denied': 'You do not have permission for this. Sign out and in again if your access has just changed.',
  'video/browser': 'This browser cannot prepare videos. Use an up-to-date Chrome.',
  'video/long': 'This video is too long. Trim it to 2 minutes and try again.',
  'video/unreadable': 'This video could not be opened. Try an MP4 file.',
  'video/stuck': 'This phone could not prepare the video. Update Chrome, or try a shorter clip.',
  'upload/slow': 'The upload stopped. Check your connection and try again.',
  'resource-exhausted': 'The free Firebase limit for today or for storage is used up.',
  unavailable: 'No connection. Check your internet and try again.',
};
const quiet = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request'];
function fail(e) { console.error(e); if (!quiet.includes(e?.code)) toast(ERR[e?.code] || 'That did not work. Try again.'); }

/* ---------- shared pieces ---------- */
// "10 to 12 July", because the year is already the heading.
const noYear = t => dates(t).replace(/ \d{4}$/, '');
const row = t => html`<li><a href="#trip-${t.id}"><span class="date">${noYear(t)}</span><span><strong>${t.title}</strong><span class="where">${t.region}</span>${t.dateNote && html`<span class="where">${t.dateNote}</span>`}</span></a></li>`;

// Day plan: blocks split by a blank line. Line 1 title, line 2 facts, an optional "Profile:" line, then text.
function dayPlan(t) {
  const stages = String(t.plan || '').split(/\n\s*\n/).map(b => b.trim()).filter(Boolean).map(b => {
    const [title, facts = '', ...rest] = b.split('\n').map(x => x.trim());
    const p = rest.find(l => /^profile:/i.test(l));
    const points = p ? p.replace(/^profile:/i, '').split(',').map(x => x.trim().match(/^(.+?)\s+(\d+)$/)).filter(Boolean).map(m => [m[1], +m[2]]) : [];
    return { title, facts, points, text: rest.filter(l => l !== p).join(' ') };
  });
  if (!stages.length) return '';
  const all = stages.flatMap(x => x.points.map(q => q[1])), lo = Math.min(...all) - 250, hi = Math.max(...all);
  return html`<section class="plan"><h2>${stages.length > 1 ? 'Day by day' : 'The route'}</h2>${stages.length > 4 && overview(stages)}<ol>${stages.map((x, i) => html`<li><div><h3>${stages.length > 1 && html`<span>Day ${i + 1}</span>`} ${x.title}</h3><p class="help">${x.facts}</p><p>${x.text}</p></div>
    ${x.points.length > 1 && profile(x.points, lo, hi)}</li>`)}</ol>
    ${all.length > 0 && html`<p class="help">The drawings show the heights of the main points. Distances between them are not to scale.</p>`}</section>`;
}
// The whole trek in one line: a dot for every night, a label for the start and the highest point.
function overview(stages) {
  const pts = []; stages.forEach(s => s.points.forEach((p, i) => { if (i || !pts.length) pts.push({ n: p[0], m: p[1], night: i === s.points.length - 1 }); }));
  if (pts.length < 5) return '';
  const W = 720, H = 250, ms = pts.map(p => p.m), hi = Math.max(...ms), lo = Math.min(...ms) - (hi - Math.min(...ms)) * .15;
  const x = i => 8 + i * (W - 16) / (pts.length - 1), y = m => 72 + (hi - m) / (hi - lo) * (H - 72), top = ms.indexOf(hi);
  const label = (i, a) => { const ly = a === 'start' ? Math.min(...ms.slice(0, 5).map(y)) : y(pts[i].m); return html`<text x="${a === 'start' ? 0 : x(i)}" y="${ly - 44}" text-anchor="${a}">${pts[i].n}</text><text class="m" x="${a === 'start' ? 0 : x(i)}" y="${ly - 15}" text-anchor="${a}">${num(pts[i].m)} m</text>`; };
  const d = 'M' + pts.map((p, i) => `${x(i).toFixed(1)} ${y(p.m).toFixed(1)}`).join('L');
  return html`<svg class="profile whole" viewBox="0 0 ${W} ${H}" role="img" aria-label="Heights of the whole trek, from ${num(pts[0].m)} metres to ${num(hi)} metres at ${pts[top].n}">
    <path class="area" d="${d}V${H}H${x(0)}Z"/><path class="line" d="${d}"/>${pts.map((p, i) => p.night && html`<circle cx="${x(i)}" cy="${y(p.m)}" r="5"/>`)}${label(0, 'start')}${label(top, 'middle')}</svg>
    <p class="help">Each dot is a night.</p>`;
}
function profile(points, lo, hi) {
  const W = 360, H = 170, x = i => 6 + i * (W - 12) / (points.length - 1), y = m => 48 + (hi - m) / (hi - lo) * (H - 48);
  let d = `M${x(0)} ${y(points[0][1])}`;
  const up = Math.max(0, Math.floor(Math.min(...points.map(p => y(p[1]))) - 46));   // no empty sky above a low stage
  for (let i = 1; i < points.length; i++) { const c = (x(i - 1) + x(i)) / 2; d += `C${c} ${y(points[i - 1][1])} ${c} ${y(points[i][1])} ${x(i)} ${y(points[i][1])}`; }
  return html`<svg class="profile" viewBox="0 ${up} ${W} ${H - up}" role="img" aria-label="${points.map(p => `${p[0]} ${num(p[1])} metres`).join(', ')}">
    <path class="area" d="${d}V${H}H${x(0)}Z"/><path class="line" d="${d}"/>
    ${points.map(([n, m], i) => { const a = i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle', tx = i === 0 ? 0 : i === points.length - 1 ? W : x(i);
      // After a steep descent the line would cross a label above the last point, so it goes below.
      const under = i === 0 ? y(m) - y(points[1][1]) > 60 : i === points.length - 1 && points[i - 1][1] - m > 500, ty = y(m) + (under ? 20 : -28);
      return html`<circle cx="${x(i)}" cy="${y(m)}" r="4"/><text x="${tx}" y="${ty}" text-anchor="${a}">${n}</text><text class="m" x="${tx}" y="${ty + 16}" text-anchor="${a}">${num(m)} m</text>`; })}</svg>`;
}
const tipList = t => t.tips && html`<section class="tips"><h2>Good to know</h2><dl>${t.tips.split('\n').filter(l => l.trim()).map(l => { const i = l.indexOf(':');
  return html`<div><dt>${i > 0 ? l.slice(0, i) : ''}</dt><dd>${l.slice(i + 1).trim()}</dd></div>`; })}</dl></section>`;

// Without a date a trip comes last in its year.
const sortKey = (t, dir) => t.startDate || yearOf(t) + (dir > 0 ? '-99' : '-00');
const byDate = dir => (a, b) => dir * sortKey(a, dir).localeCompare(sortKey(b, dir));
function byYear(list) {
  const out = new Map();
  for (const t of list) { const y = yearOf(t); out.has(y) ? out.get(y).push(t) : out.set(y, [t]); }
  return [...out];
}

function shell(group, page, body) {
  const on = (p, label, href) => html`<a href="${href}" ${page === p && new Raw('aria-current="page"')}>${label}</a>`;
  return html`
  ${store.demo && html`<div class="demo"><div class="wrap"><label for="persona">Demo. View as</label>
    <select id="persona">${[['visitor', 'Visitor'], ['newcomer', 'New person'], ['member', 'Member'], ['admin', 'Admin']].map(([v, l]) =>
      html`<option value="${v}" ${store.persona === v && new Raw('selected')}>${l}</option>`)}</select></div></div>`}
  <header><div class="wrap top">
    <a class="brand" href="#${group}"><img src="icons/logo.svg" alt="MCH" width="114" height="40"><span>${site.name}</span></a>
    <nav aria-label="Pages">${on('join', 'Join', '#join')}${user?.admin && html`<a href="#admin" ${page === 'admin' && new Raw('aria-current="page"')}>Admin${waiting > 0 && html` <b class="count" aria-label="${waiting} waiting">${waiting}</b>`}</a>`}${on('account', user ? 'Account' : 'Sign in', '#account')}</nav>
  </div>
  <nav class="wrap tabs" aria-label="Groups">${Object.entries(GROUPS).map(([k, g]) =>
    html`<a href="#${k}" ${(page === k || page === 'trip' && last === k) && new Raw('aria-current="page"')}>${g.tab}</a>`)}</nav></header>
  <main id="main" tabindex="-1">${body}</main>
  <footer><div class="wrap"><span>${site.name}</span>
    ${installEvent && html`<button class="link" data-act="install">Install the app</button>`}
    ${site.legalNoticeUrl && html`<a href="${site.legalNoticeUrl}">Legal notice</a>`}
    ${site.privacyUrl && html`<a href="${site.privacyUrl}">Privacy</a>`}</div></footer>`;
}

/* ---------- pages ---------- */
async function groupPage(g) {
  const G = GROUPS[g], all = (await loadTrips()).filter(t => t.group === g);
  const planned = all.filter(t => t.status === 'planned').sort(byDate(1)), done = all.filter(t => t.status === 'past').sort(byDate(-1));
  const plans = byYear(planned), past = byYear(done), main = planned.find(t => t.main);
  if (!plans.some(([y]) => y === site.planYear)) plans.unshift([site.planYear, []]);
  const since = done.length ? `${plural(done.length, G.one)} since ${yearOf(done.at(-1))}.` : '';
  const year = ([y, list], none) => html`<section class="year"><h3>${y}</h3>${list.length ? html`<ul>${list.map(row)}</ul>` : html`<p class="empty">${none}</p>`}</section>`;
  return html`<section class="hero"><div class="wrap">${main
      ? html`<p class="kicker">${main.plan ? 'Our main plan' : 'Our plan'} for ${yearOf(main)}</p><h1>${main.title}</h1><p>${dates(main)}${main.dateNote && html`<br>${main.dateNote}`}${!main.plan && html`<br>${main.region}`}</p><a class="btn" href="#trip-${main.id}">${main.plan ? 'See the day-by-day plan' : 'See the plan'}</a>`
      : html`<h1>${G.tab}</h1><p>${since}${!planned.length && ` The next one is still open.`}</p>${!isMember(g) && html`<a class="btn" href="#join">Ask to join</a>`}`}</div>${new Raw(SCENES[g])}</section>
    <div class="next"><div class="wrap"><h2>Plans</h2>${user?.admin && html`<p><button class="btn quiet" data-act="edit" data-id="">Add a trip</button></p>`}${plans.map(p => year(p, 'Nothing planned yet.'))}</div></div>
    <div class="wrap log"><h2>Where we have been</h2>${main && since && html`<p class="help">${since}</p>`}${past.length ? past.map(p => year(p)) : html`<p class="empty">Past trips will appear here.</p>`}
      ${main && !isMember(g) && html`<p class="ask"><a class="btn quiet" href="#join">Ask to join the ${G.tab.toLowerCase()} group</a></p>`}</div>`;
}

async function tripPage(id) {
  const t = (await loadTrips()).find(x => x.id === id);
  if (!t) return html`<div class="wrap page"><h1>Trip not found</h1><p>It may have been removed. <a href="#${last}">See all trips</a></p></div>`;
  last = t.group;
  const past = t.status === 'past';
  const notes = past ? (await store.comments(id, user?.uid)).sort((a, b) => a.createdAt - b.createdAt) : [];
  const G = GROUPS[t.group], inside = user?.admin || isMember('hike') || isMember('bike');
  const { going, own } = inside ? await store.parts(id, user.uid).catch(() => ({ going: [] })) : { going: [] };
  const pics = (await store.photos(id, inside).catch(() => [])).sort((a, b) => a.createdAt - b.createdAt);
  const names = inside && notes.length ? await store.commentNames(id).catch(() => ({})) : {};
  going.sort((a, b) => a.name.localeCompare(b.name));
  shots = pics;
  return html`<section class="hero small"><div class="wrap"><a class="up" href="#${t.group}">All ${G.tab.toLowerCase()} trips</a>
      <h1>${t.title}</h1><p>${t.region}</p></div></section>
    <div class="wrap page trip"><div class="about">
      <dl class="data"><div><dt>When</dt><dd>${dates(t)}${t.dateNote && html`<small>${t.dateNote}</small>`}</dd></div>
        ${t.distanceKm > 0 && html`<div><dt>Distance</dt><dd>${(!past || t.plan) && 'About '}${num(t.distanceKm)} km</dd></div>`}
        ${t.ascentM > 0 && html`<div><dt>Climbing</dt><dd>${(!past || t.plan) && 'About '}${num(t.ascentM)} m</dd></div>`}
        ${t.difficulty && html`<div><dt>Level</dt><dd>${LEVEL[t.difficulty]}</dd></div>`}
        ${t.spots > 0 && (!past || inside) && html`<div><dt>${past ? 'Took part' : 'Places'}</dt><dd>${t.spots}</dd></div>`}</dl>
      <div class="prose">${paras(t.summary)}</div>
      ${/^https:\/\//.test(t.routeUrl || '') && html`<p><a href="${t.routeUrl}" target="_blank" rel="noopener noreferrer">See the map on ${siteName(t.routeUrl)}</a></p>`}
      ${!past && !inside && html`<a class="btn" href="#join-${t.id}">Ask to take part</a>`}
      ${user?.admin && html`<div class="row manage"><button class="btn quiet" data-act="edit" data-id="${t.id}">Edit trip</button><button class="link" data-act="delTrip" data-id="${t.id}" data-sure="Delete trip, comments, photos and videos?">Delete trip</button></div>`}</div>
      ${inside && html`<section class="part"><h2>${past ? 'Who was there' : 'Who is coming'}</h2>
        ${going.length ? html`<ul class="rows">${going.map(p => html`<li><strong>${p.name}</strong>${user.admin && p.uid !== user.uid && html`<button class="link" data-act="dropPart" data-id="${p.id}" data-sure="Remove from trip?">Remove</button>`}</li>`)}</ul>` : html`<p class="empty">Nobody is on the list yet.</p>`}
        ${own ? html`<p>${PART[own.status]}</p>${own.status !== 'declined' && html`<button class="link" data-act="leaveTrip" data-id="${own.id}" data-sure="${own.status === 'approved' ? 'Take you off the list?' : 'Withdraw it?'}">${own.status === 'approved' ? (past ? 'I was not there' : 'I can no longer come') : 'Withdraw request'}</button>`}`
        : mine.some(m => m.status === 'approved') && html`<form data-form="askTrip" data-id="${t.id}" class="stack">${!past && !user.admin && html`<label for="pn">Note for the organisers (optional)</label><textarea id="pn" name="note" rows="2" maxlength="1000"></textarea>`}
          <button class="btn">${past ? 'I was on this trip' : user.admin ? 'I am coming' : 'Ask to take part'}</button>${!user.admin && html`<p class="help">An admin confirms it before your name appears.</p>`}</form>`}</section>`}
      ${dayPlan(t)}${tipList(t)}
      ${(pics.length > 0 || inside || t.links) && html`<section class="photos"><h2>Photos and videos</h2>
        ${pics.length > 0 ? html`<ul>${pics.map((p, i) => html`<li><button data-act="photo" data-id="${i}" ${p.secs && new Raw('class="film"')} aria-label="${p.secs ? 'Play video' : 'Open photo'}, ${i + 1} of ${pics.length}"><img src="${p.thumb}" alt="" loading="lazy">${p.secs && html`<span>${clock(p.secs)}</span>`}</button></li>`)}</ul>` : !t.links && html`<p class="empty">Nothing here yet.</p>`}
        ${links(t).length > 0 && html`<p class="row">${links(t).map(u => html`<a class="btn quiet" href="${u}" target="_blank" rel="noopener noreferrer">Watch on ${siteName(u)}</a>`)}</p>`}
        ${inside && (isMember(t.group) ? html`<label class="btn quiet pick">${user.admin ? 'Add photos or videos' : 'Add photos'}<input type="file" id="addphotos" data-id="${t.id}" accept="${user.admin ? 'image/*,video/*' : 'image/*'}" multiple></label>
            <p class="help" id="photohelp" role="status">Everyone can see them, visitors to this site too.${user.admin && ' Videos can be up to 2 minutes long.'}</p>` : html`<p class="help">Members of the ${G.tab.toLowerCase()} group can add photos.</p>`)}</section>`}
      ${past && html`<section class="insights"><h2>Insights from participants</h2>
        ${notes.length ? notes.map(c => html`<article class="note ${c.status}"><header><strong>${inside ? names[c.id] || c.name || 'A member' : 'A member'}</strong> <time>${fmt(c.createdAt, { month: 'long', year: 'numeric' })}</time>
          ${c.status === 'pending' && html`<span class="tag">Waiting for approval</span>`}${c.status === 'declined' && html`<span class="tag">Not published</span>`}</header>
          ${paras(c.text)}
          ${c.uid === user?.uid ? html`<button class="link" data-act="delComment" data-id="${c.id}" data-sure="Delete for good?">Delete</button>`
            : user?.admin && c.status === 'approved' && html`<button class="link" data-act="hideComment" data-id="${c.id}" data-sure="Unpublish it?">Unpublish</button>`}</article>`)
          : html`<p class="empty">Nobody has written about this trip yet.</p>`}
        ${isMember(t.group) ? html`<form data-form="comment" data-id="${t.id}" class="stack"><label for="note">What should others know about this trip?</label>
            <textarea id="note" name="text" rows="5" maxlength="3000" required aria-describedby="notehelp"></textarea>
            <p class="help" id="notehelp">Your comment is public once an admin approves it. Only members see your name.</p>
            <button class="btn">Send for approval</button></form>`
          : html`<p class="help">Members of the ${G.tab.toLowerCase()} group can add insights. <a href="#join">Ask to join</a></p>`}</section>`}
    </div>`;
}

function authBox(why) {
  const mode = ui.auth, off = store.demo && new Raw('disabled');
  return html`<div class="auth">${why && html`<p>${why}</p>`}
    <button class="btn wide" data-act="google">Continue with Google</button>
    ${store.demo && html`<p class="help">In this demo the button signs you in as a sample new person. Email sign-in is switched off here.</p>`}
    <form data-form="${mode}" class="stack">
      ${mode === 'signup' && html`<label for="an">Your name</label><input id="an" name="name" autocomplete="name" maxlength="80" required ${off}>`}
      <label for="ae">Email</label><input id="ae" name="email" type="email" autocomplete="email" required ${off}>
      ${mode !== 'reset' && html`<label for="ap">Password</label><input id="ap" name="password" type="password" minlength="8" autocomplete="${mode === 'signup' ? 'new-password' : 'current-password'}" required ${off}>`}
      <button class="btn wide quiet" ${off}>${{ signin: 'Sign in', signup: 'Create account', reset: 'Send reset link' }[mode]}</button></form>
    <p class="swap">${mode !== 'signin' && html`<button class="link" data-act="auth" data-id="signin">I have an account</button>`}
      ${mode !== 'signup' && html`<button class="link" data-act="auth" data-id="signup">Create an account</button>`}
      ${mode === 'signin' && html`<button class="link" data-act="auth" data-id="reset">Forgot password</button>`}</p></div>`;
}

const PART = { pending: 'Your request is waiting for an admin.', approved: 'You are on the list.', declined: 'An admin did not accept your request. Talk to the organisers if you have questions.' };
const STATUS = { pending: 'Waiting for an answer', approved: 'Member', declined: 'Not accepted' };
const memberCards = () => mine.map(m => html`<article class="note"><header><strong>${GROUPS[m.group].tab} group</strong> <span class="tag ${m.status}">${STATUS[m.status]}</span></header>
  ${m.reply && html`<p>Reply from the organisers: ${m.reply}</p>`}
  ${m.status !== 'declined' && !user.admin && html`<button class="link" data-act="leave" data-id="${m.id}" data-sure="${m.status === 'approved' ? 'Leave the group?' : 'Withdraw it?'}">${m.status === 'approved' ? 'Leave group' : 'Withdraw request'}</button>`}</article>`);

async function joinPage(tripId) {
  const plans = (await loadTrips()).filter(t => t.status === 'planned').sort(byDate(1));
  const pick = plans.find(t => t.id === tripId), free = Object.keys(GROUPS).filter(g => !mine.some(m => m.group === g));
  const first = pick?.group && free.includes(pick.group) ? pick.group : free.includes(last) ? last : free[0];
  const head = html`<h1>Ask to join</h1><p class="lead">Tell us which group you are interested in and ask us anything. An organiser reads every request and answers here.</p>`;
  if (!user) return html`<div class="wrap page narrow">${head}${authBox('Sign in first, so we can send you an answer.')}</div>`;
  return html`<div class="wrap page narrow">${head}${memberCards()}
    ${pick && isMember(pick.group) && html`<p>You are already in the ${GROUPS[pick.group].tab.toLowerCase()} group, so ask on the page of <a href="#trip-${pick.id}">${pick.title}</a>.</p>`}
    ${free.length ? html`<form data-form="join" class="stack">
      <fieldset><legend>${mine.length ? 'Also join' : 'Group'}</legend>${free.map(g => html`<label class="check"><input type="checkbox" name="group" value="${g}" ${g === first && new Raw('checked')}> ${GROUPS[g].tab}</label>`)}</fieldset>
      <label for="jn">Your name</label><input id="jn" name="name" maxlength="80" autocomplete="name" value="${user.name}" required>
      <label for="jx">Experience</label><select id="jx" name="experience"><option>Beginner</option><option>Regular</option><option>Experienced</option></select>
      <label for="jt">Trip you are interested in</label><select id="jt" name="tripId"><option value="">No particular trip</option>
        ${plans.filter(t => free.includes(t.group)).map(t => html`<option value="${t.id}" ${t.id === tripId && new Raw('selected')}>${t.title}</option>`)}</select>
      <label for="jm">Your questions, and a little about you</label><textarea id="jm" name="message" rows="5" maxlength="2000" required></textarea>
      <p class="help">Only the organisers see your request and email address.</p>
      <button class="btn">Send request</button></form>` : ''}</div>`;
}

async function accountPage() {
  if (!user) return html`<div class="wrap page narrow"><h1>${{ signin: 'Sign in', signup: 'Create an account', reset: 'Reset your password' }[ui.auth]}</h1>${authBox('')}</div>`;
  return html`<div class="wrap page narrow"><h1>${user.name}</h1><p>${user.email}</p>
    ${mine.length ? memberCards() : html`<p class="empty">You are not in a group yet. <a href="#join">Ask to join</a></p>`}
    <p><button class="btn quiet" data-act="signout">Sign out</button></p>
    <details><summary>User ID</summary><p class="help">An organiser may ask for this when helping with your account.</p><p><code>${user.uid}</code></p></details></div>`;
}

async function adminPage() {
  if (!user?.admin) return html`<div class="wrap page narrow"><h1>Admin</h1><p>${user ? 'Your account is not an admin.' : 'Sign in with an admin account to continue.'}</p>${!user && html`<a class="btn" href="#account">Sign in</a>`}</div>`;
  const [all, pend, list, admins, parts] = await Promise.all([store.allMemberships(), store.pendingComments(), loadTrips(), store.admins(), store.pendingParts()]);
  parts.sort((a, b) => a.requestedAt - b.requestedAt);
  const isAdmin = uid => admins.some(a => a.id === uid);
  const names = pend.length ? await store.commentNames().catch(() => ({})) : {};
  const reqs = all.filter(m => m.status === 'pending').sort((a, b) => a.requestedAt - b.requestedAt);
  waiting = reqs.length + pend.length + parts.length;
  const title = id => list.find(t => t.id === id)?.title;
  const tab = (k, label, n) => html`<button data-act="tab" data-id="${k}" aria-pressed="${ui.admin === k}">${label}${n > 0 && html` <b class="count">${n}</b>`}</button>`;
  const fresh = UPDATES.filter(u => (list.find(t => t.id === u.id)?.rev || 0) < u.rev);
  const views = {
    requests: () => html`${parts.length > 0 && html`<h2>Taking part in a trip</h2>${parts.map(p => html`<article class="note"><header><strong>${p.name}</strong> <span class="chip ${p.group}">${GROUPS[p.group].tab}</span></header>
        <p>${list.find(t => t.id === p.tripId)?.status === 'past' ? 'Was on' : 'Wants to come on'} <a href="#trip-${p.tripId}">${title(p.tripId) || 'a deleted trip'}</a>.</p>${paras(p.note)}
        <div class="row"><button class="btn" data-act="okPart" data-id="${p.id}">Approve</button><button class="btn quiet" data-act="noPart" data-id="${p.id}">Decline</button></div></article>`)}
      <h2>Joining a group</h2>`}${reqs.length ? reqs.map(m => html`<form class="note" data-form="decide" data-id="${m.id}"><header><strong>${m.name}</strong> <span class="chip ${m.group}">${GROUPS[m.group].tab}</span></header>
        <p class="help">${m.email}${!m.emailVerified && ' (email not confirmed)'}<br>${m.experience}${title(m.tripId) && `, interested in ${title(m.tripId)}`}<br>Sent ${fmt(m.requestedAt, { day: 'numeric', month: 'long' })}</p>
        ${paras(m.message)}
        <label for="r-${m.id}">Reply (optional)</label><textarea id="r-${m.id}" name="reply" rows="2" maxlength="1000"></textarea>
        <div class="row"><button class="btn" value="approved">Approve</button><button class="btn quiet" value="declined">Decline</button></div></form>`)
      : html`<p class="empty">${parts.length ? 'Nobody is waiting to join a group.' : 'No requests are waiting.'}</p>`}`,
    comments: () => pend.length ? pend.sort((a, b) => a.createdAt - b.createdAt).map(c => html`<article class="note"><header><strong>${names[c.id] || c.name || 'A member'}</strong> on <a href="#trip-${c.tripId}">${title(c.tripId) || 'a deleted trip'}</a></header>
        ${paras(c.text)}<div class="row"><button class="btn" data-act="okComment" data-id="${c.id}">Approve</button><button class="btn quiet" data-act="noComment" data-id="${c.id}">Decline</button></div></article>`)
      : html`<p class="empty">No comments are waiting.</p>`,
    members: () => html`<h2>Admins</h2><p class="help">Admins can approve people and comments, edit trips, add videos, remove photos, and add or remove other admins.</p>
      <ul class="rows">${admins.map(a => { const m = all.find(x => x.uid === a.id); return html`<li><span><strong>${m?.name || a.name}</strong><br><span class="help">${m?.email || a.email}</span></span>
        ${a.id === user.uid ? html`<span class="help">You</span>` : html`<button class="link" data-act="removeAdmin" data-id="${a.id}" data-sure="Remove as admin?">Remove as admin</button>`}</li>`; })}</ul>
      ${Object.entries(GROUPS).map(([g, G]) => {
        const ms = all.filter(m => m.group === g && m.status === 'approved').sort((a, b) => a.name.localeCompare(b.name));
        return html`<h2>${G.tab}, ${plural(ms.length, 'member')}</h2><ul class="rows">${ms.map(m => html`<li><span><strong>${m.name}</strong><br><span class="help">${m.email}${!m.emailVerified && ' (email not confirmed)'}</span></span>
          ${isAdmin(m.uid) ? html`<span class="help">Admin</span>` : html`<span class="acts"><button class="link" data-act="makeAdmin" data-id="${m.id}" data-sure="Give full admin access?">Make admin</button><button class="link" data-act="removeMember" data-id="${m.id}" data-sure="Remove from group?">Remove</button></span>`}</li>`)}</ul>`; })}
      ${all.some(m => m.status === 'declined') && html`<h2>Declined requests</h2><ul class="rows">${all.filter(m => m.status === 'declined').map(m => html`<li><span><strong>${m.name}</strong> <span class="chip ${m.group}">${GROUPS[m.group].tab}</span><br><span class="help">${m.email}</span></span>
          <button class="link" data-act="approveMember" data-id="${m.id}">Approve after all</button></li>`)}</ul>`}`,
    trips: () => ui.edit !== null ? tripForm(list.find(t => t.id === ui.edit)) : html`${fresh.length > 0 && html`<div class="note"><header><strong>New trip details are ready</strong></header><p>${[...new Set(fresh.map(u => u.title))].join(', ')}</p><button class="btn" data-act="loadUpdates">Load them</button></div>`}<p><button class="btn" data-act="edit" data-id="">Add a trip</button></p>
      ${!list.length && html`<label for="import">Or load your trip file (trips.json)</label><input id="import" type="file">`}
      <ul class="rows">${[...list].sort(byDate(-1)).map(t => html`<li><span><a href="#trip-${t.id}"><strong>${t.title}</strong></a> <span class="chip ${t.group}">${GROUPS[t.group].tab}</span><br>
        <span class="help">${dates(t)}, ${t.status === 'past' ? 'past trip' : 'planned'}${t.status === 'planned' && t.endDate && t.endDate < todayISO() ? '. The date has passed, so mark it as done to collect insights.' : ''}</span></span>
        <span class="acts">${t.status === 'planned' && html`<button class="link" data-act="done" data-id="${t.id}">Mark as done</button>`}<button class="link" data-act="edit" data-id="${t.id}">Edit</button></span></li>`)}</ul>`,
  };
  return html`<div class="wrap page"><h1>Admin</h1><div class="switch" role="group" aria-label="Admin sections">${tab('requests', 'Requests', reqs.length + parts.length)}${tab('comments', 'Comments', pend.length)}${tab('members', 'Members')}${tab('trips', 'Trips', new Set(fresh.map(u => u.id)).size)}</div>
    <div class="adminbody">${views[ui.admin]()}</div></div>`;
}

function tripForm(t) {
  const v = t || { group: last, status: 'planned', difficulty: '' };
  const opt = (o, cur) => Object.entries(o).map(([k, l]) => html`<option value="${k}" ${k === cur && new Raw('selected')}>${l}</option>`);
  const field = (n, label, type = 'text', extra = '') => html`<div><label for="t-${n}">${label}</label><input id="t-${n}" name="${n}" type="${type}" value="${n === 'year' && !v[n] ? '' : v[n] ?? ''}" ${new Raw(extra)}></div>`;
  return html`<form data-form="trip" data-id="${t?.id || ''}" class="grid"><h2>${t ? 'Edit trip' : 'Add a trip'}</h2>
    <div><label for="t-group">Group</label><select id="t-group" name="group">${opt({ hike: 'Hiking', bike: 'Cycling' }, v.group)}</select></div>
    <div><label for="t-status">Show under</label><select id="t-status" name="status">${opt({ planned: 'Plans', past: 'Past trips' }, v.status)}</select></div>
    ${field('title', 'Title', 'text', 'required maxlength="120"')}${field('region', 'Region', 'text', 'maxlength="120"')}
    ${field('startDate', 'First day (can be added later)', 'date')}${field('endDate', 'Last day', 'date')}
    ${field('year', 'Year, if there is no date yet', 'number', 'min="1990" max="2100" inputmode="numeric"')}
    ${field('dateNote', 'Note on the dates', 'text', 'maxlength="120"')}
    ${field('distanceKm', 'Distance in km', 'number', 'min="0" step="any" inputmode="decimal"')}${field('ascentM', 'Climbing in metres', 'number', 'min="0" inputmode="numeric"')}
    <div><label for="t-difficulty">Level</label><select id="t-difficulty" name="difficulty">${opt(LEVEL, v.difficulty)}</select></div>
    ${field('spots', 'Places, or number who took part', 'number', 'min="0" inputmode="numeric"')}
    <div class="full"><label for="t-summary">Description</label><textarea id="t-summary" name="summary" rows="6" maxlength="4000">${v.summary}</textarea></div>
    <div class="full"><label for="t-plan">Day-by-day plan (optional)</label><textarea id="t-plan" name="plan" rows="8" maxlength="8000" aria-describedby="planhelp">${v.plan}</textarea>
      <p class="help" id="planhelp">Leave an empty line between days. Line 1 is the title, line 2 the distance and climbing, then the text. A line such as "Profile: La Fouly 1610, Champex-Lac 1466" draws the heights.</p></div>
    <div class="full"><label for="t-route">Link to a route map, for example Komoot or Outdooractive</label><input id="t-route" name="routeUrl" type="url" maxlength="500" value="${v.routeUrl || ''}"></div>
    <div class="full"><label for="t-links">Links to videos on Instagram or YouTube (one per line)</label><textarea id="t-links" name="links" rows="2" maxlength="1500">${v.links || ''}</textarea></div>
    <div class="full"><label for="t-tips">Good to know (optional)</label><textarea id="t-tips" name="tips" rows="4" maxlength="4000" aria-describedby="tipshelp">${v.tips}</textarea><p class="help" id="tipshelp">One tip per line, such as "Beds: Book early".</p></div>
    <label class="check full"><input type="checkbox" name="main" ${v.main && new Raw('checked')}> Main plan of the year, shown at the top of its tab</label>
    <div class="row full"><button class="btn">Save trip</button><button type="button" class="btn quiet" data-act="cancelEdit">Cancel</button>
      ${t && html`<button type="button" class="link" data-act="delTrip" data-id="${t.id}" data-sure="Delete trip, comments, photos and videos?">Delete trip</button>`}</div></form>`;
}

/* ---------- routing ---------- */
async function render(focus) {
  const my = ++turn;
  const hash = decodeURIComponent(location.hash.slice(1)), [name, ...rest] = hash.split('-'), id = rest.join('-');
  let page = ['hike', 'bike', 'join', 'account', 'admin', 'trip'].includes(name) ? name : 'hike', body;
  if (GROUPS[page]) last = page;
  try {
    body = GROUPS[page] ? await groupPage(page) : await { trip: () => tripPage(id), join: () => joinPage(id), account: accountPage, admin: adminPage }[page]();
  } catch (e) {
    console.error(e);
    body = html`<div class="wrap page"><h1>This page did not load</h1><p>${ERR[e?.code] || 'Check your connection and try again.'}</p><button class="btn" data-act="retry">Try again</button></div>`;
  }
  if (my !== turn) return;
  $('#app').innerHTML = put(shell(last, page, body));
  document.title = ($('main h1')?.textContent || '') + ' | ' + site.name;
  document.documentElement.dataset.group = last;
  if (focus) { scrollTo(0, 0); $('#main').focus({ preventScroll: true }); }
}

// Admins always belong to both groups, so they can also write insights and appear in the member lists.
async function joinAllGroups(u) {
  const missing = Object.keys(GROUPS).filter(g => !isMember(g));
  if (!missing.length || (!store.demo && !navigator.onLine)) return;
  const fresh = missing.filter(g => !mine.some(m => m.group === g));
  if (fresh.length) await store.requestMembership(fresh, { name: u.name.slice(0, 80), experience: '', message: '', tripId: '' });
  for (const g of missing) await store.setMembership(`${u.uid}_${g}`, 'approved', '');
  mine = await store.myMemberships(u.uid);
}

async function refreshUser(u) {
  user = u; mine = []; waiting = 0;
  if (u) try {
    mine = await store.myMemberships(u.uid);
    if (u.admin) {
      await joinAllGroups(u);
      const [a, c, p] = await Promise.all([store.allMemberships(), store.pendingComments(), store.pendingParts()]);
      waiting = a.filter(m => m.status === 'pending').length + c.length + p.length;
    }
  } catch (e) { fail(e); }
  await render();
}
const reloadMine = async () => { mine = await store.myMemberships(user.uid); await render(); };

/* ---------- photos ---------- */
const links = t => String(t.links || '').split(/\s+/).filter(u => /^https:\/\/[^\s/]+\./.test(u));
const siteName = u => { const h = new URL(u).hostname.replace(/^(www|m)\./, ''); return { 'instagram.com': 'Instagram', 'youtube.com': 'YouTube', 'youtu.be': 'YouTube', 'facebook.com': 'Facebook', 'komoot.com': 'Komoot', 'outdooractive.com': 'Outdooractive', 'alltrails.com': 'AllTrails' }[h] || h; };
// Pictures are made smaller on the phone before they are sent. Redrawing them also drops the hidden location data.
async function shrink(file) {
  let img;
  try { img = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { return null; }
  const draw = (max, q) => {
    const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', q);
  };
  let data, thumb;
  for (const [max, q] of [[1600, .8], [1600, .65], [1280, .65], [1024, .6], [800, .5]]) if ((data = draw(max, q)).length < 700000) break;
  for (const [max, q] of [[400, .7], [320, .6], [240, .5]]) if ((thumb = draw(max, q)).length < 60000) break;
  img.close();
  return { data, thumb };
}
const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
async function addPhotos(input) {
  const files = [...input.files], t = trips.find(x => x.id === input.dataset.id), label = input.parentElement;
  const say = text => { const h = $('#photohelp'); if (h && location.hash === `#trip-${t.id}` && h.textContent !== text) h.textContent = text; };
  const base = { tripId: t.id, group: t.group, uid: user.uid, public: true };
  let done = 0, silent = 0; const bad = [];
  label.classList.add('off');
  // The phone must not go to sleep while a video is being prepared.
  const awake = await navigator.wakeLock?.request('screen').catch(() => null);
  try {
    for (const [i, f] of files.entries()) {
      const nth = files.length > 1 ? `${i + 1} of ${files.length}: ` : '';
      const isVideo = f.type.startsWith('video/') || /\.(mp4|mov|m4v|webm|mkv|3gp)$/i.test(f.name);
      try {
        if (isVideo) {
          if (!user.admin) { bad.push('Only admins can add videos.'); continue; }
          say(`${nth}Preparing the video. Keep this page open.`);
          const { convertVideo } = await import('./vendor/video.js');
          const { silent: mute, mime, ...v } = await convertVideo(f, { maxSeconds: 120, maxBytes: 14e6, onProgress: (p, slow) => say(`${nth}Preparing the video, ${Math.round(p * 100)}%. ${slow ? 'This phone needs the slower way, about as long as the video itself. ' : ''}Keep this page open.`) });
          await store.addVideo({ ...base, ...v, secs: Math.max(1, v.secs) }, p => say(`${nth}Uploading the video, ${Math.round(p * 100)}%. Keep this page open.`));
          if (mute) silent++;
        } else {
          say(`${nth}Adding the photo. Keep this page open.`);
          const pic = await shrink(f);
          if (!pic) { bad.push('A photo could not be opened. Use JPG or PNG.'); continue; }
          await store.addPhoto({ ...base, ...pic });
        }
        done++;
      } catch (e) { console.error(e); bad.push(ERR[e?.code] || (isVideo ? 'A video could not be added.' : 'A photo could not be added.')); }
    }
    toast([done && `${done} added.`, silent && 'The sound of a video could not be kept.', ...new Set(bad)].filter(Boolean).join(' '));
  } finally { awake?.release().catch(() => {}); if (location.hash === `#trip-${t.id}`) await render(); }
}
let at = 0, playing = '';
async function showPhoto(i) {
  at = (i + shots.length) % shots.length;
  const p = shots[at], box = $('#viewer'), mayDelete = user && (user.admin || p.uid === user.uid);
  if (playing) { URL.revokeObjectURL(playing); playing = ''; }
  box.innerHTML = put(html`<div class="stage"><img src="${p.thumb}" alt="${p.secs ? 'Video' : 'Photo'} ${at + 1} of ${shots.length}"></div>
    <div class="bar"><span>${at + 1} of ${shots.length}<b role="status">${p.secs && ' Loading the video'}</b></span>
      ${mayDelete && html`<button class="link" data-act="delPhoto" data-id="${p.id}" data-sure="Delete for good?">Delete</button>`}
      ${user?.admin && html`<button class="link" data-act="sharePhoto" data-id="${p.id}">${p.public ? 'Members only' : 'Show to everyone'}</button>`}
      ${shots.length > 1 && html`<button class="link" data-act="photo" data-id="${at - 1}">Previous</button><button class="link" data-act="photo" data-id="${at + 1}">Next</button>`}
      <button class="link" data-act="closePhoto">Close</button></div>`);
  if (!box.open) box.showModal();
  const img = box.querySelector('img'), src = p.secs ? await store.videoFile(p.id) : await store.photoFile(p.id);
  if (!img.isConnected || !box.open) return;   // moved on while it was loading
  if (!p.secs) { if (src) img.src = src; return; }
  const v = document.createElement('video');
  Object.assign(v, { controls: true, playsInline: true, autoplay: true, poster: p.thumb, src: playing = URL.createObjectURL(src) });
  box.querySelector('b').textContent = ''; img.replaceWith(v);
}
$('#viewer').addEventListener('close', () => { $('#viewer').textContent = ''; if (playing) { URL.revokeObjectURL(playing); playing = ''; } });

/* ---------- actions ---------- */
const member = async id => (await store.allMemberships()).find(m => m.id === id);
const ACT = {
  google: () => store.signInGoogle(),
  signout: () => store.signOut(),
  auth: id => { ui.auth = id; return render(); },
  tab: id => { ui.admin = id; ui.edit = null; return render(); },
  retry: () => { trips = null; return render(); },
  async install() { const e = installEvent; installEvent = null; await e.prompt(); await render(); },
  async leave(id) { await store.deleteMembership(id); await reloadMine(); },
  async delComment(id) { await store.deleteComment(id); toast('Comment deleted'); await render(); },
  async hideComment(id) { await store.setComment(id, 'declined'); toast('Comment unpublished'); await render(); },
  async okComment(id) { await store.setComment(id, 'approved'); toast('Comment approved'); await render(); },
  async noComment(id) { await store.setComment(id, 'declined'); toast('Comment declined'); await render(); },
  async leaveTrip(id) { await store.deletePart(id); toast('Done'); await render(); },
  async dropPart(id) { await store.deletePart(id); toast('Removed from the trip'); await render(); },
  async okPart(id) { await store.setPart(id, 'approved'); toast('Confirmed for the trip'); await render(); },
  async noPart(id) { await store.setPart(id, 'declined'); toast('Request declined'); await render(); },
  async loadUpdates() {
    const now = Object.fromEntries((await loadTrips()).map(t => [t.id, t])), touched = new Set();
    for (const { id, newDates, ...u } of UPDATES) {
      const { id: _, ...old } = now[id] || {};
      if (u.links && old.links) u.links = [...new Set(`${old.links} ${u.links}`.split(/\s+/))].join('\n');
      if ((old.rev || 0) >= u.rev) continue;
      const kept = old.startDate && !newDates ? { startDate: old.startDate, endDate: old.endDate } : {};
      now[id] = { ...old, ...u, ...kept }; await store.saveTrip(id, now[id]); touched.add(id);
    }
    trips = null; toast(`${plural(touched.size, 'trip')} loaded`); await render();
  },
  photo: i => showPhoto(+i),
  closePhoto: () => $('#viewer').close(),
  async delPhoto(id) { const v = shots.find(p => p.id === id).secs; await store.deletePhoto(id, v); $('#viewer').close(); toast(v ? 'Video deleted' : 'Photo deleted'); await render(); },
  async sharePhoto(id) { const p = shots.find(x => x.id === id); await store.setPhotoPublic(id, !p.public); $('#viewer').close(); toast(p.public ? 'Now only members can see it' : 'Now everyone can see it'); await render(); },
  async makeAdmin(id) { const m = await member(id); await store.addAdmin(m.uid, { name: m.name, email: m.email }); toast(`${m.name} is now an admin. They need to reload the site.`); await render(); },
  async removeAdmin(uid) { await store.removeAdmin(uid); toast('No longer an admin'); await render(); },
  async removeMember(id) { await store.deleteMembership(id); toast('Member removed'); await render(); },
  async approveMember(id) { await store.setMembership(id, 'approved', (await member(id)).reply); toast('Request approved'); await render(); },
  edit(id) { ui.admin = 'trips'; ui.edit = id; if (location.hash !== '#admin') location.hash = 'admin'; else return render(true); },
  cancelEdit() { ui.edit = null; return render(true); },
  async done(id) { const { id: _, ...t } = trips.find(x => x.id === id); await store.saveTrip(id, { ...t, status: 'past' }); trips = null; toast('Moved to past trips'); await render(); },
  async delTrip(id) { await store.deleteTrip(id); trips = null; ui.edit = null; toast('Trip deleted');
    if (location.hash.startsWith('#trip')) location.hash = last; else await render(true); },
};
const FORM = {
  signin: d => store.signIn(d.email, d.password),
  async signup(d) { await store.signUp(d.name.trim(), d.email, d.password); toast('Account created. We sent you a link to confirm your email.'); },
  async reset(d) { await store.resetPassword(d.email); ui.auth = 'signin'; toast('If that address has an account, a reset link is on its way.'); await render(); },
  async join(d, form) {
    const groups = new FormData(form).getAll('group');
    if (!groups.length) return toast('Choose at least one group.');
    await store.requestMembership(groups, { name: d.name.trim(), experience: d.experience, message: d.message.trim(), tripId: d.tripId });
    toast('Request sent. The answer will appear on this page.'); await reloadMine(); scrollTo(0, 0);
  },
  async comment(d, form) {
    const t = trips.find(x => x.id === form.dataset.id), m = mine.find(x => x.group === t.group);
    await store.addComment({ tripId: t.id, group: t.group, uid: user.uid, name: m.name, text: d.text.trim() });
    toast('Sent for approval'); await render();
  },
  async askTrip(d, form) {
    const t = trips.find(x => x.id === form.dataset.id), m = mine.find(x => x.group === t.group && x.status === 'approved') || mine.find(x => x.status === 'approved');
    await store.askTrip({ tripId: t.id, group: t.group, uid: user.uid, name: m.name, note: (d.note || '').trim() });
    if (user.admin) await store.setPart(`${t.id}_${user.uid}`, 'approved');
    toast(user.admin ? 'You are on the list' : 'Request sent'); await render();
  },
  async decide(d, form, value) { await store.setMembership(form.dataset.id, value, d.reply.trim()); toast(value === 'approved' ? 'Request approved' : 'Request declined'); await render(); },
  async trip(d, form) {
    d.endDate ||= d.startDate;
    if (d.endDate < d.startDate) return toast('The last day is before the first day.');
    if (!d.startDate && !d.year) return toast('Enter the first day, or at least the year.');
    if (!d.startDate) d.endDate = '';
    for (const k of ['distanceKm', 'ascentM', 'spots', 'year']) d[k] = Number(d[k]) || 0;
    const t = d, old = trips.find(x => x.id === form.dataset.id);
    if (old?.rev) t.rev = old.rev;
    t.title = t.title.trim(); t.main = 'main' in d;
    await store.saveTrip(form.dataset.id, t);
    trips = null; ui.edit = null; toast('Trip saved'); await render(true);
  },
};
const LOCAL = ['auth', 'tab', 'retry', 'install', 'edit', 'cancelEdit', 'signout', 'photo', 'closePhoto'];
async function busy(btn, name, job) {
  // Firestore would hold an offline write back without a word, so say it here.
  if (!store.demo && !navigator.onLine && !LOCAL.includes(name)) return toast(ERR.unavailable);
  if (btn) btn.disabled = true;
  try { await job(); } catch (e) { fail(e); } finally { if (btn) btn.disabled = false; }
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  // Anything that removes something asks once more, on the button itself.
  if (b.dataset.sure && !b.dataset.armed) {
    const label = b.textContent; b.dataset.armed = 1; b.textContent = b.dataset.sure; b.classList.add('armed');
    setTimeout(() => { delete b.dataset.armed; b.textContent = label; b.classList.remove('armed'); }, 4000);
    return;
  }
  busy(b, b.dataset.act, () => ACT[b.dataset.act](b.dataset.id));
});
document.addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target, d = Object.fromEntries(new FormData(f));
  if (['text', 'message', 'title', 'name'].some(k => k in d && !d[k].trim())) return toast('Fill in the empty field first.');
  busy(e.submitter, f.dataset.form, () => FORM[f.dataset.form](d, f, e.submitter?.value));
});
document.addEventListener('change', e => {
  if (e.target.id === 'persona') store.become(e.target.value);
  if (e.target.id === 'addphotos' && e.target.files.length) busy(e.target, 'addphotos', () => addPhotos(e.target));
  if (e.target.id === 'import') busy(e.target, 'import', async () => {
    let list;
    try { list = JSON.parse(await e.target.files[0].text()); } catch { return toast('This file could not be read. Choose trips.json.'); }
    if (!Array.isArray(list) || !list.every(t => t.id && t.title && GROUPS[t.group])) return toast('This is not a trip file. Choose trips.json.');
    await store.importTrips(list); trips = null; toast(`${plural(list.length, 'trip')} loaded`); await render();
  });
});
document.addEventListener('keydown', e => {
  if ($('#viewer').open && shots.length > 1 && /^Arrow(Left|Right)$/.test(e.key)) busy(null, 'photo', () => showPhoto(at + (e.key === 'ArrowLeft' ? -1 : 1)));
});
$('#viewer').addEventListener('click', e => { if (e.target.id === 'viewer') e.target.close(); });
addEventListener('hashchange', () => { $('#viewer').close(); if (!location.hash.startsWith('#admin')) ui.edit = null; render(true); });
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e; if (store && !document.querySelector('form')) render(); });

/* ---------- start ---------- */
async function findConfig() {
  if (forceDemo) return null;
  if (firebaseConfig) return firebaseConfig;
  const KEY = 'firebase-config';
  try {
    const res = await fetch('/__/firebase/init.json');   // provided by Firebase Hosting
    const cfg = res.ok ? await res.json() : null;
    if (cfg?.apiKey) { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch { /* storage off */ } return cfg; }
  } catch { /* offline or not on Firebase Hosting */ }
  try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; }
}
const cfg = await findConfig();
store = (await import(cfg ? './store-firebase.js' : './store-demo.js')).createStore(cfg);
await render();
store.watchUser(refreshUser);
if ('serviceWorker' in navigator && !forceDemo) navigator.serviceWorker.register('sw.js').catch(() => {});
