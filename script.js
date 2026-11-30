'use strict';

const SPECTRE = {
  discordUrl: 'https://discord.gg/e8QQgYRaUJ',
  plans: [
    { en: '1 Day', it: '1 giorno', price: 0 },
    { en: '3 Days', it: '3 giorni', price: 5 },
    { en: '1 Week', it: '1 settimana', price: 10 },
    { en: '1 Month', it: '1 mese', price: 12, was: 15 },
    { en: '3 Months', it: '3 mesi', price: 20, was: 25 },
    { en: 'Lifetime', it: 'A vita', price: 25, was: 35 },
  ],
};

const IT = {
  nav_how: 'Come funziona', nav_price: 'Prezzi', nav_media: 'Media', nav_rules: 'Regole',
  ticket: 'Apri un ticket', join: 'Entra nel Discord', get: 'Prendi una key',
  sub: 'Iniezione con un clic, aggiornamenti regolari e massima stabilità.',
  trial: '1 giorno di prova: gratis',
  p1: 'Iniezione con un clic', p2: 'Aggiornamenti regolari', p3: 'Massima stabilità',
  how_h: 'Come funziona',
  s1t: 'Ottieni la key', s1d: 'Apri un ticket su Discord e scegli Acquisto.',
  s2t: 'Attiva nel loader', s2d: 'Accedi con Discord e inserisci la tua licenza.',
  s3t: 'Premi F1 in gioco', s3d: 'Il menu si apre con F1.',
  price_h: 'Prezzi', price_p: 'Scegli la durata. Gli acquisti passano da un ticket su Discord.',
  pay_h: 'Pagamenti', pay1: 'Metodo di pagamento confermato.',
  pay2: 'Chiedi allo staff di confermare la disponibilità nel ticket.',
  pay3: 'Lo staff invia i dati di pagamento dentro il ticket. Non condividere mai password o dati della carta.',
  sup_h: 'Ticket', sup_p: 'Un ticket per argomento. Scegli la categoria giusta.',
  c1: 'Acquisto', c2: 'Domanda generale', c3: 'Supporto', c4: 'Segnalazione',
  media_h: 'Programma Media',
  media_q: 'Vuoi diventare un Media ufficiale di Spectre? Cerchiamo content creator che vogliano far crescere il progetto con noi.',
  media_cta: 'Candidati con un ticket',
  b1: 'Sconti riservati sull’acquisto delle key.',
  b2: 'Estensioni gratuite della licenza in base agli acquisti generati.',
  b3: 'Ruolo Media ufficiale nel server Discord.',
  b4: 'Le condizioni si concordano direttamente con gli Owner.',
  rules_h: 'Regole della community',
  r1t: '01 · Rispetto', r1d: 'Rispetta tutti i membri. Sono vietati insulti, discriminazioni, molestie, minacce e bullismo.',
  r2t: '02 · Spam e Pubblicità', r2d: 'Vietati spam, flood, menzioni inutili e pubblicità non autorizzate dallo staff.',
  r3t: '03 · Contenuti e Sicurezza', r3d: 'Vietati contenuti NSFW, illegali, offensivi, file sospetti e condivisione di informazioni personali.',
  r4t: '04 · Utilizzo del Server', r4d: 'Usa correttamente canali e bot. Mantieni nickname e avatar appropriati. È vietato impersonare utenti o staff.',
  r5t: '05 · Moderazione', r5d: 'Rispetta le decisioni dello staff. Reclami e segnalazioni vanno fatti privatamente tramite ticket.',
  r_end: 'Entrando nel server accetti queste regole e i Termini di Servizio di Discord. Le violazioni possono comportare avvertimenti, timeout o ban permanenti.',
  free: 'Gratis', plan_cta: 'Apri un ticket', trial_cta: 'Provalo gratis',
};

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const T = (key, en) => (lang === 'it' ? IT[key] : en);

let lang = (navigator.language || '').toLowerCase().startsWith('it') ? 'it' : 'en';
try { lang = localStorage.getItem('spectre-lang') || lang; } catch { /* storage unavailable */ }

function bindDiscord() {
  for (const a of $$('[data-discord]')) {
    if (!SPECTRE.discordUrl) { a.hidden = true; continue; }
    a.href = SPECTRE.discordUrl;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
  }
}

function renderPlans() {
  const cards = SPECTRE.plans.map((plan, i) => {
    const off = plan.was ? Math.round((1 - plan.price / plan.was) * 100) : 0;
    const amount = plan.price ? `${plan.price.toFixed(2)}€` : T('free', 'Free');
    const was = plan.was ? `<s>${plan.was.toFixed(2)}€</s>` : '';
    const cta = plan.price ? T('plan_cta', 'Open a ticket') : T('trial_cta', 'Try it free');
    const card = document.createElement('article');
    card.className = 'card price';
    card.style.setProperty('--i', i);
    card.innerHTML = `<h3>${plan[lang]}</h3><div class="amt">${amount}${was}</div>${off ? `<span class="off">−${off}%</span>` : ''}<a class="btn alt" data-discord>${cta}</a>`;
    return card;
  });
  $('#plans').replaceChildren(...cards);
  bindDiscord();
}

function applyLang() {
  document.documentElement.lang = lang;
  for (const el of $$('[data-i18n]')) {
    el.dataset.en ??= el.textContent;
    el.textContent = lang === 'it' ? (IT[el.dataset.i18n] ?? el.dataset.en) : el.dataset.en;
  }
  $('#lang').textContent = lang === 'it' ? 'EN' : 'IT';
  renderPlans();
}

$('#lang').addEventListener('click', () => {
  lang = lang === 'it' ? 'en' : 'it';
  try { localStorage.setItem('spectre-lang', lang); } catch { /* storage unavailable */ }
  applyLang();
});

const marquee = $('.marq div');
marquee.append(...[...marquee.children].map(node => node.cloneNode(true)));

const reveal = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    entry.target.classList.add('in');
    reveal.unobserve(entry.target);
  }
}, { threshold: 0.15 });
$$('.reveal').forEach(el => reveal.observe(el));

const nav = $('.nav');
const onScroll = () => nav.classList.toggle('solid', window.scrollY > 24);
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();

let frame = 0;
window.addEventListener('pointermove', event => {
  const card = event.target.closest?.('.card');
  if (card) {
    const box = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${event.clientX - box.left}px`);
    card.style.setProperty('--my', `${event.clientY - box.top}px`);
  }
  if (frame) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    document.documentElement.style.setProperty('--x', `${event.clientX}px`);
    document.documentElement.style.setProperty('--y', `${event.clientY}px`);
  });
}, { passive: true });

$('#yr').textContent = new Date().getFullYear();
applyLang();
