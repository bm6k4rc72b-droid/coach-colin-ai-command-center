// The article on a web page without the page round it: menus, side boxes, cookie bars, "most read" and link lists are taken out, headings
// and lists stay. Used by wiki.mjs read (fewer tokens for a page) and sources.mjs (a number in a side box does not support a claim).
// Ideas from webforai, charlotte, mcp-read-website-fast, webfetch and fatsearch (Apache-2.0 and MIT); written fresh.
const VOID = new Set('area base br col embed hr img input link meta source track wbr'.split(' '));
const DROP = new Set('head script style noscript nav footer aside svg form template iframe button select dialog canvas object'.split(' '));
const JUNK = /(^|[\s_-])(cookies?|consent|gdpr|newsletter|subscribe|signup|related|recommend\w*|most-?read|trending|share|social|sharing|breadcrumbs?|sidebar|side-?bar|advert\w*|ads?|promo\w*|sponsor\w*|comments?|popup|modal|paywall|skip|menu|toolbar|pagination|read-?more|also-?like)([\s_-]|$)/i;
const ROLE = /role\s*=\s*["']?(navigation|banner|complementary|contentinfo|search|dialog|menu)/i;
const attr = (a, k) => { const m = new RegExp(`\\b${k}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i').exec(a || ''); return m ? m[1] ?? m[2] ?? m[3] : ''; };

function tree(html) {
  const root = { tag: '#', a: '', kids: [] }, stack = [root], re = /<!--[\s\S]*?(?:-->|$)|<![^>]*>|<(\/?)([a-zA-Z][\w:-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>|[^<]+|</g; let m;
  const top = () => stack[stack.length - 1];
  while ((m = re.exec(html))) {
    if (!m[2]) { if (!m[0].startsWith('<!')) top().kids.push(m[0] === '<' ? '&lt;' : m[0]); continue; }
    const tag = m[2].toLowerCase();
    if (m[1]) { for (let i = stack.length - 1; i > 0; i--) if (stack[i].tag === tag) { stack.length = i; break; } continue; }
    if (tag === 'script' || tag === 'style' || tag === 'noscript') { const e = new RegExp(`</${tag}\\s*>`, 'gi'); e.lastIndex = re.lastIndex; const x = e.exec(html); re.lastIndex = x ? e.lastIndex : html.length; continue; }
    if ((tag === 'p' || tag === 'li' || tag === 'tr' || tag === 'td') && top().tag === tag) stack.pop(); // <p> and <li> are often left open
    const n = { tag, a: m[3], kids: [] }; top().kids.push(n); if (!VOID.has(tag) && !/\/\s*$/.test(m[3]) && stack.length < 400) stack.push(n);
  }
  return root;
}
const letters = s => s.replace(/&[#\w]+;/g, 'x').replace(/\s+/g, '').length;
function weigh(n) { let all = 0, link = 0, links = 0; for (const k of n.kids) if (typeof k === 'string') all += letters(k); else { weigh(k); all += k.all; link += k.tag === 'a' ? k.all : k.link; links += k.tag === 'a' ? 1 : k.links; } n.all = all; n.link = link; n.links = links; }
function cut(n, total) {
  n.kids = n.kids.filter(k => {
    if (typeof k === 'string') return true; if (DROP.has(k.tag) || ROLE.test(k.a) || /\bhidden\b(?!\s*=\s*["']?until)/i.test(k.a.replace(/"[^"]*"|'[^']*'/g, '')) || (k.tag === 'header' && k.links > 2 && k.link > k.all * 0.5)) return false;
    // an unlucky class name does not lose the article: only a small part of the page may go for its name
    if (JUNK.test(attr(k.a, 'class') + ' ' + attr(k.a, 'id')) && k.all < total * 0.3) return false;
    if (/^(ul|ol|div|section|table)$/.test(k.tag) && k.links >= 4 && k.link > k.all * 0.7) return false; // a list of links is a menu
    cut(k, total); return true;
  });
}
const find = (n, f, out = []) => { for (const k of n.kids) if (typeof k !== 'string') { if (f(k)) out.push(k); else find(k, f, out); } return out; };
const back = n => n.kids.map(k => typeof k === 'string' ? k : `<${k.tag}${k.tag === 'a' ? ` href="${attr(k.a, 'href').replace(/"/g, '&quot;')}"` : ''}>${VOID.has(k.tag) ? '' : back(k) + `</${k.tag}>`}`).join('');
// the part of the page worth reading, still as HTML; the whole page when nothing in it looks like an article
export function article(html) {
  const root = tree(String(html)); weigh(root); const total = root.all; cut(root, total); weigh(root);
  const main = find(root, k => k.tag === 'article' || k.tag === 'main' || /role\s*=\s*["']?main/i.test(k.a)).sort((a, b) => b.all - a.all)[0], best = main && main.all > root.all * 0.5 ? main : root;
  return best.all < 40 || best.all < total * 0.03 ? String(html) : back(best);
}
// the links on the page: [{ url, words }], outside links and the page itself left out
export function linksIn(html, from) {
  const out = new Map(), here = new URL(from); for (const m of String(html).matchAll(/<a\b((?:"[^"]*"|'[^']*'|[^>"'])*)>([\s\S]*?)<\/a>/gi)) { let u; try { const h = attr(m[1], 'href'); if (!h) continue; u = new URL(h.replace(/&amp;/g, '&'), here); } catch { continue; } u.hash = ''; if (u.host !== here.host || !/^https?:$/.test(u.protocol) || u.href === here.href || /\.(jpe?g|png|gif|svg|webp|mp4|mp3|zip)$/i.test(u.pathname)) continue; out.set(u.href, ((out.get(u.href) || '') + ' ' + m[2].replace(/<[^>]+>/g, ' ') + ' ' + decodeURIComponent(u.pathname.replace(/%(?![0-9a-f]{2})/gi, '')).replace(/[\/_-]+/g, ' ')).trim()); }
  return [...out].map(([url, words]) => ({ url, words }));
}
