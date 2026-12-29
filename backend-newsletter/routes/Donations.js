import express from "express";
import { QueryTypes } from "sequelize";
import sequelize from "../config/database.js";
import Donation from "../models/Donation.js";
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

const getParisCurrentYear = () => Number(
  new Intl.DateTimeFormat("en", { timeZone: "Europe/Paris", year: "numeric" }).format(new Date()),
);

const getRequestedYear = (req, res) => {
  const year = req.query.year === undefined ? getParisCurrentYear() : Number(req.query.year);
  if (!Number.isInteger(year) || year < 1900 || year > 9999) {
    res.status(400).json({ error: "L'année demandée est invalide." });
    return null;
  }
  return year;
};

// Les routes annuelles lisent exclusivement les agrégats anonymes créés par la migration.
router.get("/years", async (_req, res) => {
  try {
    const years = await sequelize.query(
      "SELECT DISTINCT year FROM public.donation_yearly_archives ORDER BY year DESC",
      { type: QueryTypes.SELECT },
    );
    const availableYears = [...new Set([getParisCurrentYear(), ...years.map(({ year }) => Number(year))])]
      .sort((a, b) => b - a);
    return res.status(200).json({ years: availableYears });
  } catch (error) {
    console.error("Erreur years :", error);
    return res.status(500).json({ error: error.message });
  }
});

// Total d'une année civile définie en Europe/Paris, plus le nombre anonyme de dons.
router.get("/annee", async (req, res) => {
  const year = getRequestedYear(req, res);
  if (year === null) return;

  try {
    const [summary] = await sequelize.query(
      `SELECT COALESCE(SUM(total_amount), 0)::numeric AS total,
              COALESCE(SUM(donation_count), 0)::bigint AS "donationCount"
       FROM public.donation_yearly_archives WHERE year = :year`,
      { replacements: { year }, type: QueryTypes.SELECT },
    );
    const total = Number(summary.total) || 0;
    const donationCount = Number(summary.donationCount) || 0;
    return res.status(200).json({ year, total, totalAnnee: total, donationCount });
  } catch (error) {
    console.error("Erreur annee :", error);
    return res.status(500).json({ error: error.message });
  }
});

// Série complète des 12 mois de l'année choisie, sans information nominative.
router.get("/mois", async (req, res) => {
  const year = getRequestedYear(req, res);
  if (year === null) return;

  try {
    const rows = await sequelize.query(
      `SELECT month, total_amount AS total
       FROM public.donation_yearly_archives WHERE year = :year ORDER BY month`,
      { replacements: { year }, type: QueryTypes.SELECT },
    );
    const byMonth = new Map(rows.map(({ month, total }) => [Number(month), Number(total)]));
    const donsParMois = Array.from({ length: 12 }, (_, index) => ({
      month: index + 1,
      total: byMonth.get(index + 1) || 0,
    }));
    const now = new Date();
    const parisParts = new Intl.DateTimeFormat("en", {
      timeZone: "Europe/Paris", year: "numeric", month: "numeric",
    }).formatToParts(now);
    const parisYear = Number(parisParts.find(({ type }) => type === "year").value);
    const parisMonth = Number(parisParts.find(({ type }) => type === "month").value);
    const totalMois = year === parisYear ? donsParMois[parisMonth - 1].total : 0;
    return res.status(200).json({ year, total: totalMois, totalMois, donsParMois });
  } catch (error) {
    console.error("Erreur mois :", error);
    return res.status(500).json({ error: error.message });
  }
});

// Compatibilité : nombre de dons de l'année demandée (jamais de noms ou d'emails).
router.get("/donors/count", async (req, res) => {
  const year = getRequestedYear(req, res);
  if (year === null) return;

  try {
    const [result] = await sequelize.query(
      `SELECT COALESCE(SUM(donation_count), 0)::bigint AS count
       FROM public.donation_yearly_archives WHERE year = :year`,
      { replacements: { year }, type: QueryTypes.SELECT },
    );
    const count = Number(result.count) || 0;
    return res.status(200).json({ year, count, totalDonors: count, donationCount: count });
  } catch (error) {
    console.error("Erreur donors/count :", error);
    return res.status(500).json({ error: error.message });
  }
});

export default router;
