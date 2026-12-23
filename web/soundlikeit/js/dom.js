// Builds elements with text nodes only (never HTML strings), so nothing a person types can become markup.
export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c !== undefined && c !== null && c !== false) el.append(c.nodeType ? c : document.createTextNode(String(c)));
  return el;
}
export const $ = (s, r = document) => r.querySelector(s);
// Replace all children; null/false entries are skipped (never rendered as text).
export function setChildren(el, ...kids) { while (el.firstChild) el.removeChild(el.firstChild); for (const k of kids.flat()) if (k != null && k !== false) el.append(k); }
