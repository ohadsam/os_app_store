// "New phone kit": honest checklist for moving the whole family of apps to a new phone. No data leaves the device; each app keeps its own backup.
import { h, setChildren, toast } from '../util.js';
import { t, loc } from '../i18n.js';
import { getInstalled, setInstalled } from '../store.js';
import { icon } from '../icons.js';

/** Apps worth listing: anything that installs on a phone (APK or web app). Pure. */
export const kitApps = (catalog) => catalog.apps.filter((a) => (a.platforms.includes('android') && a.apk.state !== 'none') || a.links.web);
export function phonePage(catalog) {
  const root = h('section', { class: 'page phone' });
  function paint() {
    const installed = getInstalled(), apps = kitApps(catalog);
    setChildren(root,
      h('a', { class: 'back', href: '#/settings' }, icon('back', 'flip-rtl'), t('nav.settings')),
      h('h1', null, t('kit.title')), h('p', { class: 'lead' }, t('kit.lead')),
      h('section', { class: 'card-block' }, h('h2', null, t('kit.old')), h('ol', { class: 'bullets' }, [1, 2, 3].map((i) => h('li', null, t(`kit.o${i}`))))),
      h('section', { class: 'card-block' }, h('h2', null, t('kit.new')), h('ol', { class: 'bullets' }, [1, 2, 3, 4].map((i) => h('li', null, t(`kit.n${i}`))))),
      h('section', { class: 'card-block' }, h('h2', null, t('kit.apps')), h('p', { class: 'muted' }, t('kit.appsHint')),
        h('ul', { class: 'links' }, apps.map((a) => h('li', null,
          h('label', { class: 'radio' }, h('input', { type: 'checkbox', checked: !!installed[a.id], onchange: (e) => { setInstalled(a.id, e.currentTarget.checked ? a.version : null); toast(t(e.currentTarget.checked ? 'kit.marked' : 'kit.unmarked')); } }), h('span', null, `${loc(a.name)} `, h('span', { class: 'muted' }, `v${a.version}`))),
          h('a', { href: `#/app/${a.id}` }, t('card.details')))))),
      h('section', { class: 'card-block' }, h('h2', null, t('kit.shared')), h('p', null, t('kit.sharedText'))));
  }
  paint(); return root;
}
