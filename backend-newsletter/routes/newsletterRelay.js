import { Router } from "express";
import {
  sendConfirmationEmail,
  sendUnsubscribeEmail,
} from "../utils/send-email.js";

const router = Router();
const isValidEmail = (email) =>
  typeof email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

router.post("/subscribe", async (req, res) => {
  const { email } = req.body ?? {};
  if (!isValidEmail(email)) {
    return res.status(400).json({ error: "Adresse email invalide ou manquante." });
  }

  try {
    await sendConfirmationEmail(email);
    return res.status(200).json({ message: "Email de confirmation envoyé." });
  } catch (error) {
    console.error("❌ Échec du relais d'inscription newsletter :", error);
    return res.status(502).json({ error: "Impossible d'envoyer l'email de confirmation." });
  }
});

router.post("/unsubscribe", async (req, res) => {
  const { email, reason = "", comment = "" } = req.body ?? {};
  if (!isValidEmail(email)) {
    return res.status(400).json({ error: "Adresse email invalide ou manquante." });
  }
  if (typeof reason !== "string" || typeof comment !== "string") {
    return res.status(400).json({ error: "La raison et le commentaire doivent être des chaînes de caractères." });
  }

  try {
    await sendUnsubscribeEmail(email, reason, comment);
    return res.status(200).json({ message: "Email de désinscription envoyé." });
  } catch (error) {
    console.error("❌ Échec du relais de désinscription newsletter :", error);
    return res.status(502).json({ error: "Impossible d'envoyer l'email de désinscription." });
  }
});

export default router;
