import puppeteer from 'puppeteer';
import { Buffer } from 'node:buffer';

const escapeHtml = (value = '') => String(value).replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[character]));

const getSafeUrl = (value, { frontendOrigin, backendOrigin }) => {
  const source = String(value || '').trim();
  if (!source) return '';
  if (/^data:image\/(?:png|jpe?g|gif|webp|svg\+xml);base64,/i.test(source)) return source;
  try {
    if (/^https?:\/\//i.test(source)) {
      const url = new URL(source);
      return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
    }
    const origin = source.startsWith('/uploads/') ? backendOrigin : frontendOrigin;
    return new URL(source.replace(/^\/+/, ''), `${origin}/`).href;
  } catch { return ''; }
};

const renderText = (value, origins) => {
  const text = String(value || '');
  const urlPattern = /(https?:\/\/[^\s<>"']+|www\.[^\s<>"']+)/gi;
  let html = '';
  let lastIndex = 0;
  for (const match of text.matchAll(urlPattern)) {
    const rawUrl = match[0];
    const cleanUrl = rawUrl.replace(/[),.!?;:]+$/, '');
    const start = match.index;
    const href = getSafeUrl(cleanUrl.startsWith('www.') ? `https://${cleanUrl}` : cleanUrl, origins);
    html += escapeHtml(text.slice(lastIndex, start));
    html += href ? `<a href="${escapeHtml(href)}">${escapeHtml(cleanUrl)}</a>` : escapeHtml(cleanUrl);
    html += escapeHtml(rawUrl.slice(cleanUrl.length));
    lastIndex = start + rawUrl.length;
  }
  return `${html}${escapeHtml(text.slice(lastIndex))}`.replace(/\r?\n/g, '<br>');
};

const renderImage = (src, alt, origins, className = '') => {
  const safeSrc = getSafeUrl(src, origins);
  return safeSrc ? `<img class="${className}" src="${escapeHtml(safeSrc)}" alt="${escapeHtml(alt)}">` : '';
};

const formatDate = (value) => {
  if (!value) return '';
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? escapeHtml(value)
    : new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).format(date);
};

const createNewsletterHtml = (newsletter, origins) => {
  const title = String(newsletter.title || 'Newsletter').trim() || 'Newsletter';
  const issue = newsletter.number ? `N° ${escapeHtml(newsletter.number)}` : '';
  const date = formatDate(newsletter.date);
  const banner = renderImage(newsletter.bannerImage, 'Bannière de la newsletter', origins, 'banner');
  const president = renderImage(newsletter.presidentImage, 'Portrait de la présidente', origins, 'president-photo');
  const edito = String(newsletter.edito || '').trim();
  const blocks = Array.isArray(newsletter.blocks) ? newsletter.blocks : [];
  const articles = blocks.map((block, index) => {
    const image = block.mediaType === 'video'
      ? '<div class="video-placeholder">Vidéo — aperçu non disponible en version imprimée</div>'
      : renderImage(block.image, `Illustration de l’article ${index + 1}`, origins, 'article-photo');
    const color = /^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i.test(block.styles?.color || '') ? block.styles.color : '#27332d';
    const fontSize = /^(?:[0-9.]+(?:px|rem|em|pt|%))$/.test(block.styles?.fontSize || '') ? block.styles.fontSize : '10.5pt';
    return `<article class="article-card">${image ? `<div class="article-media">${image}</div>` : ''}<div class="article-copy" style="color:${color};font-size:${fontSize}">${renderText(block.text, origins)}</div></article>`;
  }).join('');

  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
<style>
@page { size: A4 portrait; margin: 0; }
* { box-sizing: border-box; }
html, body { margin: 0; width: 100%; min-height: 100%; }
body { background: #4caf50; color: #26332b; font-family: Arial, "Alegreya Sans", sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.page { width: 100%; padding: 9mm 10mm; }
.masthead { overflow: hidden; border-radius: 9px; background: #fff; box-shadow: 0 3px 12px #17652d33; }
.banner { display: block; width: 100%; max-height: 72mm; object-fit: cover; }
.title-panel { padding: 7mm 8mm; color: #fff; text-align: center; background: #176b37; }
h1 { margin: 0; font-size: 23pt; line-height: 1.18; overflow-wrap: anywhere; }
.issue { margin: 2mm 0 0; color: #e8ffe9; font-size: 10pt; }
.edito { display: grid; grid-template-columns: 39mm minmax(0, 1fr); gap: 6mm; align-items: center; margin: 7mm 0; padding: 7mm; border-radius: 9px; background: #fff; border-left: 5px solid #176b37; box-shadow: 0 3px 12px #17652d25; break-inside: avoid; page-break-inside: avoid; }
.president-photo { display: block; width: 100%; max-height: 53mm; object-fit: cover; border-radius: 7px; }
.edito h2 { margin: 0 0 3mm; color: #176b37; font-size: 13pt; }
.edito-copy, .article-copy { font-size: 10.5pt; line-height: 1.55; overflow-wrap: anywhere; }
.article-card { display: grid; grid-template-columns: 38% minmax(0, 1fr); gap: 6mm; align-items: center; margin: 0 0 6mm; padding: 6mm; border-radius: 9px; background: #fff; box-shadow: 0 3px 12px #17652d25; break-inside: avoid; page-break-inside: avoid; }
.article-media { min-width: 0; }
.article-photo { display: block; width: 100%; max-height: 64mm; object-fit: cover; border-radius: 6px; }
.video-placeholder { min-height: 35mm; display: flex; align-items: center; justify-content: center; padding: 5mm; border-radius: 6px; background: #e7f3e8; color: #176b37; text-align: center; font-size: 10pt; font-weight: 700; }
.article-copy a, .edito-copy a { color: #1267a5; text-decoration: underline; overflow-wrap: anywhere; }
.article-card:nth-child(even) { grid-template-columns: minmax(0, 1fr) 38%; }
.article-card:nth-child(even) .article-media { order: 2; }
.article-card:nth-child(even) .article-copy { order: 1; }
.footer { margin-top: 7mm; padding: 5mm; border-radius: 8px; background: #176b37; color: #fff; text-align: center; font-size: 9pt; }
@media print { .edito, .article-card { break-inside: avoid; page-break-inside: avoid; } }
</style></head><body><main class="page">
<header class="masthead">${banner}<div class="title-panel"><h1>${escapeHtml(title)}</h1><p class="issue">${[issue, date].filter(Boolean).join(' · ')}</p></div></header>
${edito ? `<section class="edito">${president ? `<div>${president}</div>` : ''}<div class="edito-copy"><h2>Le mot de la Présidente</h2>${renderText(edito, origins)}</div></section>` : ''}
<section class="articles">${articles}</section><footer class="footer">© ${new Date().getFullYear()} Association Mama Esther — Tous droits réservés</footer>
</main></body></html>`;
};

export const generateNewsletterPreviewPdf = async (newsletter, { frontendOrigin, backendOrigin }) => {
  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  try {
    const page = await browser.newPage();
    await page.setContent(createNewsletterHtml(newsletter, { frontendOrigin, backendOrigin }), { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.emulateMediaType('print');
    await page.evaluate(() => Promise.race([
      Promise.all(Array.from(document.images, (image) => image.decode().catch(() => undefined))),
      new Promise((resolve) => setTimeout(resolve, 10000)),
    ]));
    return Buffer.from(await page.pdf({ format: 'A4', printBackground: true, preferCSSPageSize: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } }));
  } finally {
    await browser.close();
  }
};
