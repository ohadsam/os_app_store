// "What's new in all apps": one feed built from every app's whatsNew + updated date, with a one-tap WhatsApp message for the family.
import { h } from '../util.js';
import { t, loc, fmtDate, getLanguage } from '../i18n.js';
import { waLink, appUrl } from '../share.js';
import { icon } from '../icons.js';
import { art } from './art.js';

/** Newest first; apps without notes are skipped. Pure: language is passed in. */
export function newsItems(catalog, lang = 'he') {
  return catalog.apps
    .map((a) => ({ app: a, notes: (a.whatsNew?.[lang] || []).filter(Boolean) }))
    .filter((x) => x.notes.length)
    .sort((a, b) => (b.app.updated || '').localeCompare(a.app.updated || '') || loc(a.app.name).localeCompare(loc(b.app.name)));
}
/** The text sent to family: name, version, up to three notes and the app link. */
export function updateMessage(app, lang, tr = t) {
  const notes = (app.whatsNew?.[lang] || []).filter(Boolean).slice(0, 3).map((n) => `• ${n}`).join('\n');
  return tr('news.msg', { name: app.name[lang] || app.name.he, v: app.version, notes, url: appUrl(app.id) });
}
export function newsPage(catalog) {
  const lang = getLanguage(), items = newsItems(catalog, lang);
  return h('section', { class: 'page news' },
    h('a', { class: 'back', href: '#/' }, icon('back', 'flip-rtl'), t('nav.back')),
    h('h1', null, t('news.title')), h('p', { class: 'lead' }, t('news.lead')),
    items.length ? h('div', { class: 'results' }, items.map(({ app, notes }) => h('section', { class: 'card-block', 'aria-label': loc(app.name) },
      h('h2', null, `${loc(app.name)} `, h('span', { class: 'muted' }, `v${app.version}`)),
      app.updated ? h('p', { class: 'muted' }, fmtDate(app.updated)) : null,
      h('ul', { class: 'bullets' }, notes.map((n) => h('li', null, n))),
      h('div', { class: 'row-actions' },
        h('a', { class: 'btn btn-ghost', href: `#/app/${app.id}` }, t('card.details')),
        h('a', { class: 'btn btn-primary', href: waLink(updateMessage(app, lang)), target: '_blank', rel: 'noopener' }, icon('share'), t('news.send')))))
    ) : h('div', { class: 'empty' }, art('states/no-results', { w: 180, h: 135 }), h('b', null, t('news.none'))));
}
