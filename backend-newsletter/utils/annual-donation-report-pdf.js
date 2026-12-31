import puppeteer from "puppeteer";

const escapeHtml = (value = "") => String(value).replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;",
}[char]));
const money = (value) => `${(Number(value) || 0).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
const parisDate = (date, options) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", ...options }).format(date);

const reportHtml = ({ year, generatedAt, totals, monthly, allocation, donations }) => {
  const maxMonthly = Math.max(1, ...monthly.map(({ total }) => total));
  const months = monthly.map(({ month, total }) => `<div class="month"><b>${escapeHtml(month)}</b><div class="track"><i style="width:${Math.max(0, Math.min(100, total / maxMonthly * 100))}%"></i></div><strong>${money(total)}</strong></div>`).join("");
  const allocations = Array.isArray(allocation?.allocations) ? allocation.allocations : [];
  const allocationsHtml = allocations.length
    ? `<table><thead><tr><th>Catégorie</th><th>Lieu</th><th>Montant</th><th>Statut</th><th>Période</th><th>Note</th></tr></thead><tbody>${allocations.map((item) => `<tr><td>${escapeHtml(item.categorie || "—")}</td><td>${escapeHtml(item.lieu || "—")}</td><td>${money(item.montant)}</td><td>${escapeHtml(item.statut || "—")}</td><td>${escapeHtml(item.periode || "—")}</td><td>${escapeHtml(item.note || "—")}</td></tr>`).join("")}</tbody></table>`
    : "<p>Aucun poste d’affectation structuré renseigné.</p>";
  const donationRows = donations.length
    ? donations.map((item) => `<tr><td>${item.rang}</td><td>${money(item.montant)}</td><td>${escapeHtml(item.dateLabel)}</td><td>${escapeHtml(item.source || "—")}</td></tr>`).join("")
    : '<tr><td colspan="4">Aucun don enregistré pour cette année.</td></tr>';
  const kpis = [
    ["Total des dons reçus", totals.total, true], ["Total brut versé", totals.gross, true],
    ["Contributions facultatives HelloAsso", totals.contributions, true], ["Frais", totals.fees, true],
    ["Net perçu par l’association", totals.net, true], ["Nombre de dons", donations.length, false],
  ];
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Bilan annuel ${year}</title><style>
    @page{size:A4;margin:15mm}*{box-sizing:border-box}body{margin:0;color:#263a30;font:10pt/1.45 Arial,sans-serif}h1,h2{color:#145a3b}h1{margin:0;font-size:23pt}h2{margin:0 0 9px;font-size:14pt}header{margin-bottom:18px}.sub,.meta{color:#52665e}.meta{font-size:9pt}section{margin:0 0 18px;break-inside:auto}.kpis{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.kpi{padding:9px;border:1px solid #b7dac4;border-radius:7px;background:#f4faf6}.kpi span{display:block;color:#52665e;font-size:8pt}.kpi strong{display:block;color:#145a3b;margin-top:4px;font-size:12pt}.month{display:grid;grid-template-columns:22mm 1fr 32mm;gap:8px;align-items:center;margin:5px 0}.month>strong{text-align:right;font-size:9pt}.track{height:8px;background:#eaf2ed;border-radius:5px;overflow:hidden}.track i{display:block;height:100%;background:#16805a}p{white-space:pre-wrap;overflow-wrap:anywhere}table{width:100%;border-collapse:collapse;font-size:8pt}th,td{padding:6px;border-bottom:1px solid #dfe8e2;text-align:left;vertical-align:top;overflow-wrap:anywhere}th{background:#f2f8f4;color:#145a3b}.privacy,.footer{color:#52665e;font-size:8pt}.footer{margin-top:18px;padding-top:8px;border-top:1px solid #dfe8e2}
  </style></head><body><header><h1>Bilan annuel ${year}</h1><p class="sub">Association Mama Esther — Transparence &amp; confiance</p><p class="meta">Année civile Europe/Paris · Généré le ${escapeHtml(parisDate(generatedAt, { dateStyle: "long", timeStyle: "short" }))} (Europe/Paris)</p></header>
  <section><h2>Indicateurs annuels</h2><div class="kpis">${kpis.map(([label, value, isMoney]) => `<div class="kpi"><span>${escapeHtml(label)}</span><strong>${isMoney ? money(value) : escapeHtml(value)}</strong></div>`).join("")}</div></section>
  <section><h2>Répartition mensuelle</h2>${months}</section>
  <section><h2>Affectation des dons</h2>${allocation?.text ? `<p>${escapeHtml(allocation.text)}</p>` : "<p>Les informations d’affectation ne sont pas renseignées pour cette année.</p>"}${allocationsHtml}</section>
  <section><h2>Dons de l’année (${donations.length})</h2><table><thead><tr><th>Rang</th><th>Montant</th><th>Date (Europe/Paris)</th><th>Source</th></tr></thead><tbody>${donationRows}</tbody></table><p class="privacy">Liste anonymisée : aucun nom, email, commentaire ni identifiant de donateur n’est inclus.</p></section><footer class="footer">Association Mama Esther · ${year} · Fuseau horaire Europe/Paris</footer></body></html>`;
};

export const generateAnnualDonationReportPdf = async (report) => {
  let browser;
  try {
    browser = await puppeteer.launch({ headless: "new", args: ["--no-sandbox", "--disable-setuid-sandbox"] });
    const page = await browser.newPage();
    await page.setContent(reportHtml(report), { waitUntil: "domcontentloaded", timeout: 30000 });
    return Buffer.from(await page.pdf({ format: "A4", printBackground: true, preferCSSPageSize: true }));
  } catch (error) {
    const publicMessage = error.message?.includes("Could not find Chrome") || error.message?.includes("Could not find Chromium")
      ? "Chromium n'est pas installé ou n'est pas accessible pour Puppeteer."
      : error.message?.includes("Failed to launch") || error.message?.includes("spawn")
        ? "Puppeteer n'a pas pu démarrer Chromium. Vérifiez la configuration serveur et les dépendances système."
        : "Puppeteer a échoué pendant le rendu du document PDF.";
    const wrappedError = new Error(`Erreur de génération PDF (${error.name || "PuppeteerError"}).`);
    wrappedError.cause = error;
    wrappedError.publicMessage = publicMessage;
    throw wrappedError;
  } finally {
    if (browser) {
      await browser.close().catch((closeError) => {
        console.error("Fermeture Chromium échouée après génération PDF.", closeError.message);
      });
    }
  }
};
