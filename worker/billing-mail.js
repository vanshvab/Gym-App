/* OVERHUMAN Pro — every word the billing letters and the checkout line say, in
   one file, in English, Ukrainian and Norwegian. A new wording is a change here
   and nowhere else.

   billingLetter(kind, lang, d) → { lang, subject, heading, lead, rows, foot }
     start     the agreement, on paper: what, price, term, cancelling, withdrawing
     cancel    cancelled: until when Pro stays on
     withdraw  the withdrawal has arrived, with its date and time
     first     the first payment is coming
     renew     a yearly renewal is coming
     run       twice a year: it is still running, and how to cancel
     d { plan, price, trial, started, asked, next, until, withdrawUntil, at, terms, phone, address }
   phone and address come from wrangler.toml (SELLER_PHONE, SELLER_ADDRESS);
   while one is empty the letter leaves it out rather than showing a gap. */

export const BILL_LANGS = ['en', 'uk', 'no'];
export const billLang = l => BILL_LANGS.includes(l) ? l : 'en';
export const TERMS_URL = 'https://overhuman.app/terms.html';

const LOCALE = { en: 'en-GB', uk: 'uk-UA', no: 'nb-NO' };
const fmt = (ms, lang, o) => ms ? new Intl.DateTimeFormat(LOCALE[lang], Object.assign({ timeZone: 'Europe/Oslo' }, o)).format(new Date(ms)) : '';
const day = (ms, lang) => fmt(ms, lang, { day: 'numeric', month: 'long', year: 'numeric' }).replace(/\s*р\.$/, '');
/* Every date and time in a letter is Oslo's, and a time says so. */
const OSLO = { en: ' (Oslo time)', uk: ' (час Осло)', no: ' (norsk tid)' };
const clock = (ms, lang) => ms ? fmt(ms, lang, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }) + OSLO[lang] : '';

/* Where the plan is in the app: the path the order page names too (pro.howCancel; test/worker-billing.test.js holds them
   equal). The app has no Norwegian, so a Norwegian letter names the English buttons. */
export const PRO_PATH = { en: 'More → Plan', uk: 'Інше → План', no: 'More → Plan' };
/* 1200, 'nok' → '12 kr'; 490, 'eur' → '4.90 EUR'. */
export function moneyText(minor, currency) {
  const c = String(currency || 'nok').toUpperCase(), v = (minor || 0) / 100;
  const n = Number.isInteger(v) ? String(v) : v.toFixed(2);
  return c === 'NOK' ? n + ' kr' : n + ' ' + c;
}
const per = {
  en: { month: 'a month', year: 'a year' }, uk: { month: 'на місяць', year: 'на рік' }, no: { month: 'per måned', year: 'per år' },
};
const seller = (v, words) => ['Ivan Shvab (Shvab Systems)', words.org + ' 931 868 535', v.address, 'hello@overhuman.app', v.phone && words.tel + ' ' + v.phone].filter(Boolean).join(', ') + '.';

const TEXT = {
  en: {
    start: v => ({
      subject: 'Your OVERHUMAN Pro confirmation', heading: 'Your OVERHUMAN Pro confirmation', lead: 'This confirms your agreement.',
      rows: [
        ['What you ordered', `OVERHUMAN Pro, ${v.plan === 'year' ? 'yearly' : 'monthly'} — a digital service in the OVERHUMAN app.`],
        ['Price', `${v.price} ${v.per}, VAT included. ` + (v.trial ? `The first payment is on ${v.next}, then on the same date every ${v.plan}.` : `The first payment was on ${v.started}, the next is on ${v.next}, then on the same date every ${v.plan}.`)],
        ['Term', 'It runs until you cancel. No minimum term.'],
        ['How to cancel', `${PRO_PATH.en} → Cancel subscription, by email to hello@overhuman.app${v.phone ? ', or by phone on ' + v.phone : ''}. Cancelling takes effect from the next payment period.` + (v.trial ? ` Cancel before ${v.next} and you pay nothing.` : '')],
        ['Right to withdraw', `You can withdraw up to and including ${v.withdrawUntil}. Use “Withdraw from contract” in ${PRO_PATH.en}, or email us. You get back everything you paid within 14 days.` + (v.asked ? ` On ${v.asked} you asked for Pro to start straight away.` : '')],
        ['Price changes', 'We email you at least 30 days ahead. You can then cancel at no cost.'],
        ['Payment', 'Card payment is handled by Stripe (Link). Your receipt comes from Link.'],
        ['Your data', 'When Pro ends you keep everything you recorded, and the free version works as before.'],
        ['Complaints', 'Write to us first. If we can’t agree, you can contact the Norwegian Consumer Authority (forbrukertilsynet.no) or the consumer body in your own country.'],
        ['Seller', seller(v, { org: 'org. no.', tel: 'phone' })],
        ['Terms', `${TERMS_URL} (version ${v.terms}).`],
      ] }),
    cancel: v => ({ subject: 'Your OVERHUMAN Pro is cancelled', heading: 'Your subscription is cancelled',
      lead: `Pro stays on until ${v.until}. You won’t be charged again.`, foot: 'Everything you’ve recorded stays, and the free version works as before.' }),
    withdraw: v => ({ subject: 'We have received your withdrawal', heading: 'We have received your withdrawal',
      lead: `We received your withdrawal from OVERHUMAN Pro on ${v.date} at ${v.time}. ` + (v.trial ? 'You had paid nothing, and nothing will be charged.' : `You get back everything you paid (${v.price}) within 14 days, the same way you paid.`),
      rows: [['Agreement', `OVERHUMAN Pro, ordered on ${v.started}.`], ['Your statement', 'I withdraw from this agreement.']],
      foot: 'The subscription has ended. Your account and everything in it stay as they are.' }),
    first: v => ({ subject: `OVERHUMAN Pro: your first payment is on ${v.next}`, heading: 'Your first payment is coming',
      lead: `Your free period ends on ${v.next}. From then on OVERHUMAN Pro is ${v.price} ${v.per}, VAT included.`, foot: `Cancel before ${v.next} in ${PRO_PATH.en}, or by replying to this email, and you pay nothing.` }),
    renew: v => ({ subject: `OVERHUMAN Pro renews on ${v.next}`, heading: 'Your subscription renews soon',
      lead: `Your OVERHUMAN Pro renews on ${v.next}: ${v.price} ${v.per}, VAT included.`, foot: `You don’t want it? Cancel before ${v.next} in ${PRO_PATH.en}, or by replying to this email.` }),
    run: v => ({ subject: 'Your OVERHUMAN Pro is still running', heading: 'Your subscription is still running',
      lead: `Your OVERHUMAN Pro subscription is still running: ${v.price} ${v.per}, next payment ${v.next}. You can cancel any time in ${PRO_PATH.en} or by replying to this email.` }),
    accept: v => `I accept the [terms](${TERMS_URL}) and order OVERHUMAN Pro with an obligation to pay: ${v.price} ${v.per}, VAT included, from today until I cancel.`,
  },
  uk: {
    start: v => ({
      subject: 'Підтвердження OVERHUMAN Pro', heading: 'Підтвердження OVERHUMAN Pro', lead: 'Це підтвердження твого договору.',
      rows: [
        ['Що замовлено', `OVERHUMAN Pro ${v.per} — цифрова послуга в застосунку OVERHUMAN.`],
        ['Ціна', `${v.price} ${v.per} з ПДВ. ` + (v.trial ? `Перше списання — ${v.next}, далі того самого числа ${v.plan === 'year' ? 'щороку' : 'щомісяця'}.` : `Перше списання — ${v.started}, наступне — ${v.next}, далі того самого числа ${v.plan === 'year' ? 'щороку' : 'щомісяця'}.`)],
        ['Строк', 'Діє, доки не скасуєш. Мінімального строку немає.'],
        ['Як скасувати', `${PRO_PATH.uk} → Скасувати підписку${v.phone ? ', листом на hello@overhuman.app або телефоном ' + v.phone : ' або листом на hello@overhuman.app'}. Скасування діє з наступного платіжного періоду.` + (v.trial ? ` Якщо скасуєш до ${v.next}, не заплатиш нічого.` : '')],
        ['Право відмовитися', `Відмовитися від договору можна до ${v.withdrawUntil} включно. Натисни «Відмовитися від договору» у розділі ${PRO_PATH.uk} або напиши нам. Усе сплачене повернемо протягом 14 днів.` + (v.asked ? ` Запит почати Pro одразу записано: ${v.asked}.` : '')],
        ['Зміна ціни', 'Повідомимо листом щонайменше за 30 днів. Тоді можна скасувати без витрат.'],
        ['Оплата', 'Картку обробляє Stripe (Link). Квитанція прийде від Link.'],
        ['Твої дані', 'Коли Pro закінчиться, усі записи лишаться з тобою, а безкоштовна версія працюватиме як раніше.'],
        ['Скарги', 'Спершу напиши нам. Якщо не домовимось — звернися до норвезького Forbrukertilsynet (forbrukertilsynet.no) або до органу захисту споживачів у своїй країні.'],
        ['Продавець', seller(v, { org: 'орг. номер', tel: 'тел.' })],
        ['Умови', `${TERMS_URL} (версія ${v.terms}).`],
      ] }),
    cancel: v => ({ subject: 'Підписку OVERHUMAN Pro скасовано', heading: 'Підписку скасовано',
      lead: `Pro діє до ${v.until}. Більше списань не буде.`, foot: 'Усі твої записи лишаються, а безкоштовна версія працює як раніше.' }),
    withdraw: v => ({ subject: 'Твою відмову від договору отримано', heading: 'Твою відмову від договору отримано',
      lead: `Відмову від OVERHUMAN Pro отримано ${v.date} о ${v.time}. ` + (v.trial ? 'Нічого не було сплачено, і нічого не буде списано.' : `Усе сплачене (${v.price}) повернемо протягом 14 днів тим самим способом оплати.`),
      rows: [['Договір', `OVERHUMAN Pro, замовлено ${v.started}.`], ['Твоя заява', 'Відмовляюся від цього договору.']],
      foot: 'Підписку завершено. Акаунт і все в ньому лишаються як були.' }),
    first: v => ({ subject: `OVERHUMAN Pro: перше списання ${v.next}`, heading: 'Наближається перше списання',
      lead: `Безкоштовний період закінчується ${v.next}. Відтоді OVERHUMAN Pro коштує ${v.price} ${v.per} з ПДВ.`, foot: `Скасуй до ${v.next} у розділі ${PRO_PATH.uk} або відповіддю на цей лист — і не заплатиш нічого.` }),
    renew: v => ({ subject: `OVERHUMAN Pro продовжиться ${v.next}`, heading: 'Підписка скоро продовжиться',
      lead: `Твій OVERHUMAN Pro продовжиться ${v.next}: ${v.price} ${v.per} з ПДВ.`, foot: `Не потрібно? Скасуй до ${v.next} у розділі ${PRO_PATH.uk} або відповіддю на цей лист.` }),
    run: v => ({ subject: 'Твій OVERHUMAN Pro триває', heading: 'Твоя підписка триває',
      lead: `Твоя підписка OVERHUMAN Pro триває: ${v.price} ${v.per}, наступне списання ${v.next}. Скасувати можна будь-коли у розділі ${PRO_PATH.uk} або відповіддю на цей лист.` }),
    accept: v => `Приймаю [умови](${TERMS_URL}) і замовляю OVERHUMAN Pro з обов’язком оплати: ${v.price} ${v.per} з ПДВ, від сьогодні й доки не скасую.`,
  },
  no: {
    start: v => ({
      subject: 'Bekreftelse på OVERHUMAN Pro', heading: 'Bekreftelse på OVERHUMAN Pro', lead: 'Dette er bekreftelsen på avtalen din.',
      rows: [
        ['Hva du har bestilt', `OVERHUMAN Pro, ${v.plan === 'year' ? 'årsabonnement' : 'månedsabonnement'} — en digital tjeneste i appen OVERHUMAN.`],
        ['Pris', `${v.price} ${v.per} inkl. mva. ` + (v.trial ? `Første trekk er ${v.next}, deretter samme dato ${v.plan === 'year' ? 'hvert år' : 'hver måned'}.` : `Første trekk var ${v.started}, neste er ${v.next}, deretter samme dato ${v.plan === 'year' ? 'hvert år' : 'hver måned'}.`)],
        ['Varighet', 'Abonnementet løper til du sier det opp. Ingen bindingstid.'],
        ['Slik sier du opp', `${PRO_PATH.no} → Cancel subscription${v.phone ? ', på e-post til hello@overhuman.app eller på telefon ' + v.phone : ' eller på e-post til hello@overhuman.app'}. Oppsigelsen gjelder fra neste betalingsperiode.` + (v.trial ? ` Sier du opp før ${v.next}, betaler du ingenting.` : '')],
        ['Angrerett', `Du kan angre avtalen til og med ${v.withdrawUntil}. Bruk «Withdraw from contract» under ${PRO_PATH.no}, eller send oss en e-post. Da får du tilbake alt du har betalt, innen 14 dager.` + (v.asked ? ` Du ba ${v.asked} om at Pro skulle starte med en gang.` : '')],
        ['Prisendring', 'Vi varsler deg på e-post minst 30 dager før. Du kan da si opp uten kostnad.'],
        ['Betaling', 'Kortbetalingen går gjennom Stripe (Link). Kvitteringen får du fra Link.'],
        ['Dataene dine', 'Når Pro slutter, beholder du alt du har registrert, og gratisversjonen fungerer som før.'],
        ['Klage', 'Skriv til oss først. Blir vi ikke enige, kan du kontakte Forbrukertilsynet (forbrukertilsynet.no).'],
        ['Selger', seller(v, { org: 'org.nr.', tel: 'tlf.' })],
        ['Vilkår', `${TERMS_URL} (versjon ${v.terms}).`],
      ] }),
    cancel: v => ({ subject: 'OVERHUMAN Pro er sagt opp', heading: 'Abonnementet er sagt opp',
      lead: `Pro varer til ${v.until}. Du blir ikke belastet igjen.`, foot: 'Alt du har registrert, blir værende, og gratisversjonen fungerer som før.' }),
    withdraw: v => ({ subject: 'Vi har mottatt angremeldingen din', heading: 'Vi har mottatt angremeldingen din',
      lead: `Vi har mottatt angremeldingen din for OVERHUMAN Pro ${v.date} kl. ${v.time}. ` + (v.trial ? 'Du hadde ikke betalt noe, og du blir ikke belastet.' : `Du får tilbake alt du har betalt (${v.price}), innen 14 dager, til samme betalingsmiddel.`),
      rows: [['Avtale', `OVERHUMAN Pro, bestilt ${v.started}.`], ['Meldingen din', 'Jeg angrer denne avtalen.']],
      foot: 'Abonnementet er avsluttet. Kontoen din og alt i den blir som før.' }),
    first: v => ({ subject: `OVERHUMAN Pro: første trekk ${v.next}`, heading: 'Første trekk nærmer seg',
      lead: `Gratisperioden din varer til ${v.next}. Fra da av koster OVERHUMAN Pro ${v.price} ${v.per} inkl. mva.`, foot: `Sier du opp før ${v.next} under ${PRO_PATH.no}, eller ved å svare på denne e-posten, betaler du ingenting.` }),
    renew: v => ({ subject: `OVERHUMAN Pro fornyes ${v.next}`, heading: 'Abonnementet fornyes snart',
      lead: `OVERHUMAN Pro fornyes ${v.next}: ${v.price} ${v.per} inkl. mva.`, foot: `Vil du ikke fortsette? Si opp før ${v.next} under ${PRO_PATH.no}, eller ved å svare på denne e-posten.` }),
    run: v => ({ subject: 'Abonnementet ditt på OVERHUMAN Pro løper fortsatt', heading: 'Abonnementet ditt løper fortsatt',
      lead: `Abonnementet ditt på OVERHUMAN Pro løper fortsatt: ${v.price} ${v.per}, neste trekk ${v.next}. Du kan si opp når som helst under ${PRO_PATH.no} eller ved å svare på denne e-posten.` }),
    accept: v => `Jeg godtar [vilkårene](${TERMS_URL}) og bestiller OVERHUMAN Pro med betalingsplikt: ${v.price} ${v.per} inkl. mva., fra i dag og til jeg sier opp.`,
  },
};
const words = (lang, d) => ({
  plan: d.plan === 'year' ? 'year' : 'month', per: per[lang][d.plan === 'year' ? 'year' : 'month'], price: d.price, trial: !!d.trial,
  started: day(d.started, lang), next: day(d.next, lang), until: day(d.until, lang), withdrawUntil: day(d.withdrawUntil, lang),
  asked: d.asked ? day(d.asked, lang) + ', ' + clock(d.asked, lang) : '', date: day(d.at, lang), time: clock(d.at, lang),
  terms: d.terms || '', phone: d.phone || '', address: d.address || '',
});
export function billingLetter(kind, lang, d) {
  lang = billLang(lang);
  return Object.assign({ lang }, TEXT[lang][kind](words(lang, d)));
}
/* The line beside the terms checkbox on Stripe's page (1200 characters at most). */
export const checkoutLine = (lang, d) => TEXT[billLang(lang)].accept(words(billLang(lang), d));
