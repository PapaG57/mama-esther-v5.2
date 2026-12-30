import express from "express";
import { hash as _hash, compare as _compare } from "bcrypt";
import jwt from "jsonwebtoken";
import Admin from "../models/Admin.js";
import Donation from "../models/Donation.js";
import DonationAllocation from "../models/DonationAllocation.js";
import verifyAdmin from "../middlewares/verifyAdmin.js";
import { validateDonation } from "../middlewares/validation.js";
import Joi from "joi";

const { sign } = jwt;
const router = express.Router();

// 🔐 Route pour créer un compte administrateur
router.post("/register", async (req, res) => {
  try {
    const { identifiant, motDePasse } = req.body;

    const adminExistant = await Admin.findOne({ where: { identifiant } });
    if (adminExistant) {
      return res.status(400).json({ error: "Identifiant déjà utilisé" });
    }

    const hash = await _hash(motDePasse, 10);

    await Admin.create({
      identifiant,
      motDePasse: hash,
    });

    res.status(201).json({ message: "Administrateur créé avec succès" });
  } catch (err) {
    console.error("Erreur création admin :", err);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

// 🔑 Route de connexion administrateur
router.post("/login", async (req, res) => {
  try {
    const { identifiant, motDePasse } = req.body;

    const admin = await Admin.findOne({ where: { identifiant } });
    if (!admin) {
      return res.status(401).json({ error: "Identifiant incorrect" });
    }

    const isValid = await _compare(motDePasse, admin.motDePasse);
    if (!isValid) {
      return res.status(401).json({ error: "Mot de passe incorrect" });
    }

    const secret = process.env.JWT_SECRET || "uC6$Rs26ZHdaPTX";
    const token = sign({ id: admin.id, identifiant: admin.identifiant }, secret, { expiresIn: "7d" });

    res.json({ token });
  } catch (err) {
    console.error("Erreur de connexion admin :", err);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

// ➕ Route pour ajouter un don manuel
router.post("/manual-donation", verifyAdmin, validateDonation, async (req, res) => {
  try {
    const {
      nomDonateur,
      montant,
      email,
      message,
      commentaires,
      source,
      contributionPlateforme = 0,
      frais = 0,
    } = req.body;
    const amount = Number(montant);
    const contribution = Number(contributionPlateforme) || 0;
    const fees = Number(frais) || 0;
    const manualSource = source?.trim() && source.trim().toLowerCase() !== "helloasso"
      ? source.trim()
      : "Manuel";

    const donation = await Donation.create({
      nomDonateur: nomDonateur.trim(),
      email: email?.trim() || null,
      montant: amount,
      montantBrut: amount,
      contributionPlateforme: contribution,
      frais: fees,
      montantNet: Math.max(0, amount - contribution - fees),
      typePaiement: manualSource.toLowerCase(),
      payloadBrut: null,
      commentaires: (commentaires ?? message)?.trim() || null,
      source: manualSource,
      admin: req.admin?.identifiant || null,
      date: new Date(),
    });

    res.status(201).json({ message: "Don manuel ajouté avec succès", donation: { id: donation.id } });
  } catch (err) {
    console.error("Erreur ajout don manuel :", err);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

// 🔑 Route pour changer les identifiants (protégée)
router.put("/change-credentials", verifyAdmin, async (req, res) => {
  try {
    const { ancienMotDePasse, nouvelIdentifiant, nouveauMotDePasse } = req.body;

    // Vérifier que l'ancien mot de passe est fourni
    if (!ancienMotDePasse) {
      return res.status(400).json({ message: "L'ancien mot de passe est requis." });
    }

    // Récupérer l'admin par son ID provenant du token JWT
    const admin = await Admin.findByPk(req.admin.id);
    if (!admin) {
      return res.status(404).json({ message: "Admin introuvable." });
    }

    // Vérifier l'ancien mot de passe
    const isMatch = await _compare(ancienMotDePasse, admin.motDePasse);
    if (!isMatch) {
      return res.status(400).json({ message: "Ancien mot de passe incorrect." });
    }

    // Vérifier l'unicité de l'identifiant (uniquement si modifié)
    if (nouvelIdentifiant && nouvelIdentifiant !== admin.identifiant) {
      const exist = await Admin.findOne({ where: { identifiant: nouvelIdentifiant } });
      if (exist) {
        return res.status(400).json({ message: "Cet identifiant appartient déjà à un autre compte." });
      }
      admin.identifiant = nouvelIdentifiant;
    }

    // Mettre à jour le nouveau mot de passe si fourni
    if (nouveauMotDePasse && nouveauMotDePasse.trim() !== "") {
      admin.motDePasse = await _hash(nouveauMotDePasse.trim(), 10);
    }

    // Sauvegarder les modifications
    await admin.save();

    return res.status(200).json({ message: "Identifiants mis à jour avec succès." });
  } catch (err) {
    console.error("Erreur changement identifiants :", err);
    return res.status(500).json({ message: err.message });
  }
});

// 🔒 Route protégée : accès aux dons
router.get("/dons", verifyAdmin, async (req, res) => {
  try {
    const dons = await Donation.findAll({ order: [["date", "DESC"]] });
    res.json(dons);
  } catch (err) {
    console.error("Erreur récupération dons :", err);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

// ✏️ Route PUT pour modifier un don (protégée)
router.put("/dons/:id", verifyAdmin, async (req, res) => {
  const schema = Joi.object({
    nomDonateur: Joi.string().min(2).max(100),
    email: Joi.string().email().allow("", null),
    montant: Joi.number().positive().max(1000000),
    montantBrut: Joi.number().min(0).max(1000000),
    contributionPlateforme: Joi.number().min(0),
    frais: Joi.number().min(0),
    source: Joi.string().allow("", null),
    commentaires: Joi.string().allow("", null),
    date: Joi.date(),
  }).min(1).unknown(false);
  const { error, value } = schema.validate(req.body, { abortEarly: true, convert: true });
  if (error) {
    return res.status(400).json({ message: error.details[0].message });
  }

  try {
    const donation = await Donation.findByPk(req.params.id);
    if (!donation) {
      return res.status(404).json({ error: "Don introuvable" });
    }

    const montant = value.montant ?? Number(donation.montant);
    const montantBrut = value.montantBrut ?? Number(donation.montantBrut ?? montant);
    const contributionPlateforme = value.contributionPlateforme ?? (Number(donation.contributionPlateforme) || 0);
    const frais = value.frais ?? (Number(donation.frais) || 0);

    await donation.update({
      ...value,
      email: value.email === "" ? null : value.email,
      montant,
      montantBrut,
      contributionPlateforme,
      frais,
      montantNet: Math.max(0, montantBrut - contributionPlateforme - frais),
    });

    return res.status(200).json({ message: "Don mis à jour avec succès", donation });
  } catch (err) {
    console.error("Erreur modification don :", err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

// ✏️ Mettre à jour le texte public d'affectation des dons pour une année.
router.put("/donations/allocations/:year", verifyAdmin, async (req, res) => {
  const year = Number(req.params.year);
  if (!/^\d{4}$/.test(req.params.year) || !Number.isInteger(year) || year < 1900 || year > 9999) {
    return res.status(400).json({ error: "L'année doit être au format YYYY." });
  }
  const allocationSchema = Joi.object({
    categorie: Joi.string().allow("").max(200).required(),
    lieu: Joi.string().allow("").max(200).required(),
    montant: Joi.number().min(0).required().custom((value, helpers) => (
      Number.isFinite(value) ? value : helpers.error("number.base")
    )),
    statut: Joi.string().valid("prevu", "en_cours", "realise").required(),
    periode: Joi.string().allow("").max(100).required(),
    note: Joi.string().allow("").max(2000).required(),
  }).unknown(false);
  const schema = Joi.object({
    text: Joi.string().allow("").max(10000),
    allocations: Joi.array().items(allocationSchema).max(500),
  }).min(1).unknown(false);
  const { error, value } = schema.validate(req.body, { abortEarly: true, convert: true });
  if (error) return res.status(400).json({ error: error.details[0].message });

  try {
    const [allocation] = await DonationAllocation.findOrCreate({
      where: { year },
      defaults: { year, text: value.text ?? "", allocations: value.allocations ?? [], updatedAt: new Date() },
    });
    const updates = { updatedAt: new Date() };
    if (Object.hasOwn(value, "text")) updates.text = value.text;
    if (Object.hasOwn(value, "allocations")) updates.allocations = value.allocations;
    await allocation.update(updates);
    return res.status(200).json({
      message: "Affectation des dons enregistrée.",
      year,
      text: allocation.text || "",
      allocations: Array.isArray(allocation.allocations) ? allocation.allocations : [],
    });
  } catch (err) {
    console.error("Erreur enregistrement affectation des dons :", err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

// 🔥 Route DELETE pour supprimer un don (protégée)
router.delete("/dons/:id", verifyAdmin, async (req, res) => {
  try {
    const deleted = await Donation.destroy({ where: { id: req.params.id } });
    if (!deleted) {
      return res.status(404).json({ error: "Don introuvable" });
    }
    res.status(204).send();
  } catch (err) {
    console.error("Erreur suppression:", err);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

export default router;