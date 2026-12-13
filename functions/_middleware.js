import {withNetwork} from '../shared/site-network/network-directory.mjs';
import {ratingsVersion} from './_ratings-version.js';
async function fetchPartial(context, path) {
  const res = await context.env.ASSETS.fetch(new URL(path, context.request.url));
  if (!res.ok) return null;
  return res.text();
}

async function fetchFooterFromDb(context) {
  const db = context.env.DB;
  if (!db) return null;

  try {
    const row = await db
      .prepare(
        "SELECT html FROM site_fragments WHERE fragment_key = ? AND is_active = 1 LIMIT 1"
      )
      .bind("footer")
      .first();

    if (row && typeof row.html === "string" && row.html.trim()) {
      return row.html;
    }
  } catch (error) {
    console.warn("footer-db-fallback", error && error.message ? error.message : error);
  }

  return null;
}

async function fetchFooterHtml(context) {
  const html = (await fetchFooterFromDb(context)) || await fetchPartial(context, "/partials/footer.html");
  return publicFooterHtml(html);
}

// Both D1-managed and file-based footers are public navigation. An old D1
// fragment must not turn ordinary readers into persistent internal visitors.
export function publicFooterHtml(html) {
  if (!html) return html;
  return html.replace(/(<a\b[^>]*?\shref=["'])([^"']+)(["'])/gi, (all, before, href, after) => {
    try {
      const url = new URL(href.replaceAll('&amp;', '&'));
      const keys = ['fga_internal','fujigaoka_analytics_internal','atawi_internal'];
      if (!keys.some(key => url.searchParams.has(key))) return all;
      for (const key of keys) url.searchParams.delete(key);
      return before + url.href.replaceAll('&', '&amp;') + after;
    } catch { return all; }
  });
}

// Keep the centrally managed footer and fill only entries missing from its culture list.
function withCultureSites(html) {
  const sites = [
    ["kamon.atawi.link", "日本の家紋図鑑"],
    ["koyomiuuranai.atawi.link", "こよみくんの修行部屋（ATAWI暦占い）"],
    ["banban.atawi.link", "ATAWI 磐田南高校"],
  ];
  const hosts = new Set();
  for (const match of html.matchAll(/<a\b[^>]*?\shref=["']([^"']+)["']/gi)) {
    try { hosts.add(new URL(match[1]).hostname); } catch { /* relative link */ }
  }
  const rows = sites.filter(([host]) => !hosts.has(host)).map(([host, title]) =>
    `<li><a href="https://${host}/" target="_blank" rel="noopener"><span class="fgo-managed-footer__label">${title}</span><span class="fgo-managed-footer__desc">${host}</span></a></li>`
  ).join("");
  return html.replace(/(<nav\b[^>]*\baria-label=["']文化・芸術["'][^>]*>(?:(?!<\/nav>)[\s\S])*?)<\/ul>/i, "$1" + rows + "</ul>");
}

const CANONICAL_HOST = "iwata-monogatari.net";

// 反応ボタンを出さないページ（トップ・一覧・掲示板・管理画面など）
const NO_REACTION_PATHS = new Set(["/", "/index", "/bbs", "/c034", "/404", "/updates", "/blog", "/guide"]);
function wantsReactions(pathname) {
  const p = pathname.replace(/\/index\.html$/, "/").replace(/\.html$/, "").replace(/(.)\/+$/, "$1");
  return !NO_REACTION_PATHS.has(p) && !p.startsWith("/admin") && p !== "/search" && !p.startsWith("/search/");
}

async function onRequestOriginal(context) {
  const { request, next } = context;
  const url = new URL(request.url);
  // 磐南の人物別登録・集計は終了。旧リンクから他サイトの集計を表示しない。
  if (/^\/admin-reactions(?:\.html)?\/?$/.test(url.pathname) && url.searchParams.get("site") === "banban") {
    return new Response('<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>公開を終了しました</title><h1>この機能は公開を終了しました。</h1><p><a href="https://fujigaoka-analytics-worker.hiroyukio0122.workers.dev/">アクセス状況へ戻る</a></p></html>', {
      status: 410,
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" },
    });
  }
  const legacySearch = url.pathname === "/" && ["q", "district", "theme", "sort", "page"].some(key => url.searchParams.has(key));
  const searchContext = legacySearch || url.pathname === "/search" || url.pathname.startsWith("/search/");
  const protectLinks = html => searchContext ? html.replace(/<a\b[^>]*>/gi, tag => tag.replace(/\sreferrerpolicy=(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "").replace(/^<a\b/i, '<a referrerpolicy="origin"')) : html;

  // 旧pages.devドメインはURL単位で独自ドメインへ301（SEO評価の分散防止）
  if (url.hostname === "iwata-monogatari.pages.dev") {
    url.hostname = CANONICAL_HOST;
    return Response.redirect(url.toString(), 301);
  }

  // プレビュー用サブドメイン（*.iwata-monogatari.pages.dev）は検索エンジンに載せない
  const isPreviewHost =
    url.hostname !== CANONICAL_HOST && url.hostname.endsWith(".pages.dev");

  if (url.pathname.startsWith("/partials/") || url.pathname.startsWith("/api/")) {
    return next();
  }

  const withHostGuard = (res) => {
    const guarded = new Response(res.body, res);
    guarded.headers.set("Referrer-Policy", searchContext ? "origin" : "same-origin");
    if (url.pathname === "/data/search/manifest.json") guarded.headers.set("Cache-Control", "no-store");
    else if (/^\/data\/search\/(?:metadata\.[a-f0-9]+\.json|grams\/\d+\.[a-f0-9]+\.json|bodies\/[a-f0-9]+\.json)$/.test(url.pathname)) guarded.headers.set("Cache-Control", "public, max-age=31536000, immutable");
    if (/^\/assets\/js\/(?:article-search|search-core|search-worker|search-preferences|home-search)\.js$/.test(url.pathname) || /^\/assets\/css\/(?:article-search|site-header)\.css$/.test(url.pathname)) guarded.headers.set("Cache-Control", "no-store");
    if (isPreviewHost || /^\/search\/?$/.test(url.pathname)) guarded.headers.set("X-Robots-Tag", "noindex");
    return guarded;
  };

  const response = await next();
  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("text/html")) {
    return withHostGuard(response);
  }

  const [headerHtml, footerHtml, policyHtml, propertyHtml, reactionsHtml] = await Promise.all([
    fetchPartial(context, "/partials/header.html"),
    fetchFooterHtml(context),
    fetchPartial(context, "/partials/article-policy.html"),
    fetchPartial(context, "/partials/local-property-note.html"),
    fetchPartial(context, "/partials/article-reactions.html"),
  ]);

  if (!headerHtml || !footerHtml || !policyHtml || !propertyHtml) {
    return withHostGuard(response);
  }

  // 記事への反応ボタン：「この記事について」があればその直前、無ければ共通フッターの直前に1回だけ置く
  let reactionsPlaced = !reactionsHtml || !wantsReactions(url.pathname);
  const placeReactions = (el) => {
    if (reactionsPlaced) return;
    reactionsPlaced = true;
    el.before(reactionsHtml, { html: true });
  };

  // Legacy layouts have no shared header. Load the same reading aid once.
  let hasRatings = false;
  let hasTitle = false;
  function legacyTime() {
    if (hasRatings || !hasTitle) return "";
    hasRatings = true;
    return `<script defer src="/assets/js/iwata-ratings.js?v=${ratingsVersion}"></script>`;
  }
  const siteFooter = protectLinks(withCultureSites(footerHtml));
  return withHostGuard(new HTMLRewriter()
    .on("a", {
      element(el) {
        if (searchContext) el.setAttribute("referrerpolicy", "origin");
      },
    })
    .on('script[src^="/assets/js/iwata-ratings.js"]', { element() { hasRatings = true; } })
    .on("h1", { element() { hasTitle = true; } })
    .on("body", {
      element(el) {
        el.onEndTag(end => {
          const aid = legacyTime();
          if (aid) end.before(aid, { html: true });
        });
      },
    })
    .on("header.gh-site", {
      element(el) {
        hasRatings = true;
        el.setInnerContent(protectLinks(headerHtml.replace(/(iwata-ratings\.js)(?:\?[^"\s<>]*)?/g, `$1?v=${ratingsVersion}`)), { html: true });
      },
    })
    .on("footer.im-foot", {
      element(el) {
        placeReactions(el);
        el.setInnerContent(siteFooter + legacyTime(), { html: true });
      },
    })
    .on("footer.chimei-footer", {
      element(el) {
        el.after('<footer class="im-foot" data-chimei-portfolio aria-label="関連サイト">' + siteFooter + "</footer>", { html: true });
      },
    })
    .on("section.article-policy[data-common]", {
      element(el) {
        placeReactions(el);
        el.setInnerContent(policyHtml, { html: true });
      },
    })
    .on("section.local-property-note[data-common]", {
      element(el) {
        el.setInnerContent(propertyHtml, { html: true });
      },
    })
    .transform(response));
}

// Pages serves the repository root. Keep editorial records out of the
// public asset handler, including on preview hosts and for HEAD requests.
function isEditorialPath(url) {
  let path;
  try {
    path = decodeURIComponent(new URL(url).pathname);
  } catch {
    return true;
  }
  const parts = [];
  for (const segment of path.replaceAll("\\", "/").split("/")) {
    if (!segment || segment === ".") continue;
    if (segment === "..") parts.pop();
    else parts.push(segment);
  }
  const key = parts.join("/");
  return /^(?:docs|work|publication-records|research|scripts|tools|tests)(?:\/|$)/i.test(key)
    || /^[^/]+\.md$/i.test(key)
    || /^rename-plan(?: \(\d+\))?\.json$/i.test(key)
    || /^data\/(?:chimei-handoff|enshu-[\w-]+-review|enshu-photo-plan|content-quality-exemptions|quality-round\d+|svg-redesign-[\d-]+)\.json$/i.test(key);
}

export async function onRequest(context) {
  if (isEditorialPath(context.request.url)) {
    return new Response(null, {
      status: 404,
      headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" }
    });
  }
  return withNetwork(context, () => onRequestOriginal(context));
}
