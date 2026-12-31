import express from "express";
import { Op, QueryTypes } from "sequelize";
import rateLimit from "express-rate-limit";
import Donation from "../models/Donation.js";
import DonationAllocation from "../models/DonationAllocation.js";
import { generateAnnualDonationReportPdf } from "../utils/annual-donation-report-pdf.js";
import { sendDonConfirmationEmail, sendAdminNotificationEmail } from "../utils/send-email.js";

const router = express.Router();

// 1. POST : Créer un don
router.post("/", async (req, res) => {
  try {
    if (!req.body) {
      return res.status(400).json({ message: "Corps de requête vide." });
    }

    const { nomDonateur, montant, email, commentaires, campagne, source } = req.body;

    if (!nomDonateur || !montant) {
      return res.status(400).json({ message: "Le nom du donateur et le montant sont requis." });
    }

    const parsedMontant = Number(montant);
    if (isNaN(parsedMontant) || parsedMontant <= 0) {
      return res.status(400).json({ message: "Le montant doit être un nombre valide supérieur à 0." });
    }

    const don = await Donation.create({
      nomDonateur: nomDonateur.trim(),
      email: email ? email.trim() : null,
      montant: parsedMontant,
      source: source ? source.trim() : "formulaire",
      commentaires: commentaires ? commentaires.trim() : null,
      campagne: campagne ? campagne.trim() : null,
      date: new Date(),
    });

    if (email) {
      sendDonConfirmationEmail(email, parsedMontant).catch((err) => console.error("❌ Échec envoi email confirmation don :", err));
    }

    sendAdminNotificationEmail(email || nomDonateur, parsedMontant).catch((err) => console.error("❌ Échec envoi notification admin don :", err));

    return res.status(201).json({
      message: "Don enregistré avec succès et e-mails pris en compte 🙏",
      don,
    });
  } catch (error) {
    console.error("Erreur critique création don :", error);
    return res.status(500).json({
      message: "Erreur serveur lors de la création du don",
      erreur: error.message,
    });
  }
});

// 2. GET : Récupérer tous les dons
router.get("/", async (req, res) => {
  try {
    const dons = await Donation.findAll({
      order: [["date", "DESC"]],
    });
    return res.status(200).json(dons);
  } catch (error) {
    console.error("Erreur lors de la récupération des dons :", error);
    return res.status(500).json({ message: "Erreur serveur", erreur: error.message });
  }
});

// 3. GET : Total général récolté (/count)
router.get("/count", async (req, res) => {
  try {
    const total = (await Donation.sum("montant")) || 0;
    // Format objet JSON pour le front-end
    return res.status(200).json({ total, count: total, totalGlobal: total });
  } catch (error) {
    console.error("Erreur count :", error);
    return res.status(500).json({ error: error.message });
  }
});

const PARIS_TIME_ZONE = "Europe/Paris";
const MONTH_NAMES = ["Jan", "Fév", "Mar", "Avr", "Mai", "Juin", "Juil", "Août", "Sept", "Oct", "Nov", "Déc"];

const getParisDateParts = (date = new Date()) => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: PARIS_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  return Object.fromEntries(parts.filter(({ type }) => type !== "literal").map(({ type, value }) => [type, Number(value)]));
};

const parisWallTimeToUtc = (year, month, day, hour = 0, minute = 0, second = 0, millisecond = 0) => {
  const desiredUtc = Date.UTC(year, month - 1, day, hour, minute, second);
  let result = desiredUtc;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const paris = getParisDateParts(new Date(result));
    const representedUtc = Date.UTC(paris.year, paris.month - 1, paris.day, paris.hour, paris.minute, paris.second);
    result += desiredUtc - representedUtc;
  }
  return new Date(result + millisecond);
};

const getParisCurrentYear = () => getParisDateParts().year;
const getParisYearBounds = (year) => ({
  startOfYear: parisWallTimeToUtc(year, 1, 1),
  endOfYear: parisWallTimeToUtc(year, 12, 31, 23, 59, 59, 999),
});

const getRequestedYear = (req, res) => {
  const rawYear = req.query.year;
  const year = rawYear === undefined ? getParisCurrentYear() : Number(rawYear);
  if ((typeof rawYear === "string" && !/^\d{4}$/.test(rawYear))
      || !Number.isInteger(year) || year < 1900 || year > 9999) {
    res.status(400).json({ error: "L'année demandée doit être au format YYYY." });
    return null;
  }
  return year;
};

const getAnnualAllocationForReport = async (year) => {
  const query = (sql) => DonationAllocation.sequelize.query(sql, {
    replacements: { year },
    type: QueryTypes.SELECT,
  });

  try {
    const [row] = await query('SELECT "year", "text", "allocations" FROM "donation_allocations" WHERE "year" = :year LIMIT 1');
    return {
      text: typeof row?.text === "string" ? row.text : "",
      allocations: Array.isArray(row?.allocations) ? row.allocations : [],
    };
  } catch (error) {
    const code = error.original?.code || error.parent?.code;
    if (code === "42703") {
      // Existing table, but JSONB migration is pending: preserve legacy free text.
      try {
        const [row] = await query('SELECT "year", "text" FROM "donation_allocations" WHERE "year" = :year LIMIT 1');
        return { text: typeof row?.text === "string" ? row.text : "", allocations: [] };
      } catch (fallbackError) {
        if ((fallbackError.original?.code || fallbackError.parent?.code) === "42P01") {
          return { text: "", allocations: [] };
        }
        throw fallbackError;
      }
    }
    if (code === "42P01") return { text: "", allocations: [] };
    throw error;
  }
};

const getDonationAggregate = async (year) => {
  const { startOfYear, endOfYear } = getParisYearBounds(year);
  const where = { date: { [Op.between]: [startOfYear, endOfYear] } };
  const [total, donationsCount] = await Promise.all([
    Donation.sum("montant", { where }),
    Donation.count({ where }),
  ]);
  return { total: Number(total) || 0, donationsCount };
};

// Années présentes dans donations + l'année courante déterminée en Europe/Paris.
router.get("/years", async (_req, res) => {
  try {
    const rows = await Donation.findAll({
      attributes: ["date"],
      where: { date: { [Op.ne]: null } },
      raw: true,
    });
    const years = new Set([2025, getParisCurrentYear()]);
    rows.forEach(({ date }) => years.add(getParisDateParts(new Date(date)).year));
    return res.status(200).json({ years: [...years].sort((a, b) => b - a) });
  } catch (error) {
    console.error("Erreur years :", error);
    return res.status(500).json({ error: error.message });
  }
});

const annualReportPdfLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => res.status(429).json({
    error: "Trop de demandes de rapport PDF. Réessaie dans un instant.",
  }),
});

// PDF annuel anonymisé (aucun champ d'identité n'est sélectionné).
router.get("/report/:year/pdf", annualReportPdfLimiter, async (req, res) => {
  const rawYear = req.params.year;
  const year = Number(rawYear);
  if (!/^\d{4}$/.test(rawYear) || !Number.isInteger(year) || year < 1900 || year > 9999) {
    return res.status(400).json({ error: "L'année demandée doit être au format YYYY." });
  }

  try {
    const { startOfYear, endOfYear } = getParisYearBounds(year);
    const [rows, allocation] = await Promise.all([
      Donation.findAll({
        attributes: ["date", "montant", "montantBrut", "contributionPlateforme", "frais", "montantNet", "source"],
        where: { date: { [Op.between]: [startOfYear, endOfYear] } },
        order: [["date", "ASC"]],
        raw: true,
      }),
      getAnnualAllocationForReport(year),
    ]);

    const totalsCents = { total: 0, gross: 0, contributions: 0, fees: 0, net: 0 };
    const monthCents = new Array(12).fill(0);
    const donations = rows.map((row, index) => {
      const gross = Math.round((Number(row.montantBrut ?? row.montant) || 0) * 100);
      const contribution = Math.round((Number(row.contributionPlateforme) || 0) * 100);
      const fees = Math.round((Number(row.frais) || 0) * 100);
      const net = row.montantNet == null ? Math.round((Number(row.montant) || 0) * 100) : Math.round(Number(row.montantNet) * 100);
      const parts = getParisDateParts(new Date(row.date));
      totalsCents.total += gross;
      totalsCents.gross += gross;
      totalsCents.contributions += contribution;
      totalsCents.fees += fees;
      totalsCents.net += net;
      monthCents[parts.month - 1] += gross;
      return {
        rang: index + 1,
        montant: Number(row.montant) || 0,
        dateLabel: new Intl.DateTimeFormat("fr-FR", { timeZone: PARIS_TIME_ZONE, dateStyle: "short" }).format(new Date(row.date)),
        source: row.source || null,
      };
    });
    const eurosFromCents = (value) => value / 100;
    const pdf = await generateAnnualDonationReportPdf({
      year,
      generatedAt: new Date(),
      totals: Object.fromEntries(Object.entries(totalsCents).map(([key, value]) => [key, eurosFromCents(value)])),
      monthly: MONTH_NAMES.map((month, index) => ({ month, total: eurosFromCents(monthCents[index]) })),
      allocation: { text: allocation?.text || "", allocations: Array.isArray(allocation?.allocations) ? allocation.allocations : [] },
      donations,
    });

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="rapport-annuel-${year}.pdf"`);
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).send(pdf);
  } catch (error) {
    console.error("Erreur génération rapport annuel PDF :", error);
    const response = { error: "Impossible de générer le rapport annuel PDF." };
    if (process.env.NODE_ENV !== "production" && error.publicMessage) {
      response.detail = error.publicMessage;
    }
    return res.status(500).json(response);
  }
});

// Texte public d'affectation des dons, sans donnée nominative.
router.get("/allocations/:year", async (req, res) => {
  const year = Number(req.params.year);
  if (!/^\d{4}$/.test(req.params.year) || !Number.isInteger(year) || year < 1900 || year > 9999) {
    return res.status(400).json({ error: "L'année doit être au format YYYY." });
  }

  try {
    const allocation = await DonationAllocation.findByPk(year);
    return res.status(200).json({
      year,
      text: allocation?.text || "",
      allocations: Array.isArray(allocation?.allocations) ? allocation.allocations : [],
    });
  } catch (error) {
    console.error("Erreur récupération affectation des dons :", error);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

// Total de l'année civile Paris sélectionnée (par défaut l'année courante Paris).
router.get("/annee", async (req, res) => {
  const year = getRequestedYear(req, res);
  if (year === null) return;

  try {
    const { total, donationsCount } = await getDonationAggregate(year);
    return res.status(200).json({ total, totalAnnee: total, year, donationsCount });
  } catch (error) {
    console.error("Erreur annee :", error);
    return res.status(500).json({ error: error.message });
  }
});

// Série complète des 12 mois de l'année choisie, sans information nominative.
router.get("/mois", async (_req, res) => {
  try {
    const parisParts = getParisDateParts();
    const startOfMonth = parisWallTimeToUtc(parisParts.year, parisParts.month, 1);
    const nextMonth = parisParts.month === 12
      ? parisWallTimeToUtc(parisParts.year + 1, 1, 1)
      : parisWallTimeToUtc(parisParts.year, parisParts.month + 1, 1);
    const totalMois = Number(await Donation.sum("montant", {
      where: { date: { [Op.gte]: startOfMonth, [Op.lt]: nextMonth } },
    })) || 0;
    return res.status(200).json({ total: totalMois, totalMois });
  } catch (error) {
    console.error("Erreur mois :", error);
    return res.status(500).json({ error: error.message });
  }
});

// Bilan agrégé anonymisé : aucun identifiant personnel n'est sélectionné ni renvoyé.
router.get("/summary", async (req, res) => {
  const year = getRequestedYear(req, res);
  if (year === null) return;

  try {
    const { startOfYear, endOfYear } = getParisYearBounds(year);
    const donations = await Donation.findAll({
      attributes: ["id", "date", "montant", "montantBrut", "contributionPlateforme", "frais", "montantNet", "source"],
      where: { date: { [Op.between]: [startOfYear, endOfYear] } },
      order: [["date", "DESC"]],
      raw: true,
    });
    let totalCents = 0;
    let grossTotalCents = 0;
    let platformContributionsCents = 0;
    let feesTotalCents = 0;
    let netTotalCents = 0;
    const monthlyTotalsCents = new Array(12).fill(0);
    const tranches = [
      { tranche: "< 20€", donationsCount: 0 },
      { tranche: "20–50€", donationsCount: 0 },
      { tranche: "50–100€", donationsCount: 0 },
      { tranche: "> 100€", donationsCount: 0 },
    ];

    donations.forEach(({ date, montant, montantBrut, contributionPlateforme, frais, montantNet }) => {
      // Legacy rows without breakdown use montant as the compatible gross/total basis.
      const grossCents = Math.round((Number(montantBrut ?? montant) || 0) * 100);
      const contributionCents = Math.round((Number(contributionPlateforme) || 0) * 100);
      const feeCents = Math.round((Number(frais) || 0) * 100);
      const netCents = montantNet === null || montantNet === undefined
        ? Math.round((Number(montant) || 0) * 100)
        : Math.round(Number(montantNet) * 100);
      const parisParts = getParisDateParts(new Date(date));
      grossTotalCents += grossCents;
      platformContributionsCents += contributionCents;
      feesTotalCents += feeCents;
      netTotalCents += netCents;
      totalCents += grossCents;
      monthlyTotalsCents[parisParts.month - 1] += grossCents;
      if (grossCents < 2000) tranches[0].donationsCount += 1;
      else if (grossCents < 5000) tranches[1].donationsCount += 1;
      else if (grossCents <= 10000) tranches[2].donationsCount += 1;
      else tranches[3].donationsCount += 1;
    });

    const roundMoney = (cents) => cents / 100;
    return res.status(200).json({
      year,
      total: roundMoney(totalCents),
      grossTotal: roundMoney(grossTotalCents),
      platformContributionsTotal: roundMoney(platformContributionsCents),
      feesTotal: roundMoney(feesTotalCents),
      netTotal: roundMoney(netTotalCents),
      donationsCount: donations.length,
      donorsCount: donations.length,
      donsParMois: MONTH_NAMES.map((month, index) => ({ month, total: roundMoney(monthlyTotalsCents[index]) })),
      tranches,
      donations: donations.slice(0, 10).map(({ id, montant, date, source }) => ({
        id,
        montant: Number(montant) || 0,
        date,
        source: source || null,
      })),
    });
  } catch (error) {
    console.error("Erreur summary :", error);
    return res.status(500).json({ error: error.message });
  }
});

// Compatibilité : nombre total de dons (le modèle ne distingue pas les donateurs).
router.get("/donors/count", async (_req, res) => {
  try {
    const count = await Donation.count();
    return res.status(200).json({ count, totalDonors: count });
  } catch (error) {
    console.error("Erreur donors/count :", error);
    return res.status(500).json({ error: error.message });
  }
});

export default router;
