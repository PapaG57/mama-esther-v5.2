import { Resend } from "resend";
import dotenv from "dotenv";

dotenv.config();

const resend = new Resend(process.env.RESEND_API_KEY);
const FROM_EMAIL = process.env.RESEND_FROM_EMAIL || "onboarding@resend.dev";
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || "florent.gerard@mamaesther.org";

const SITE_ASSETS_BASE_URL = "https://www.mamaesther.org/assets";

const EMAIL_ASSETS = {
  banniere: `${SITE_ASSETS_BASE_URL}/covers/banner-news.webp`,
  photoMama: `${SITE_ASSETS_BASE_URL}/mentions/president-mama.webp`,
  logoMama: `${SITE_ASSETS_BASE_URL}/mentions/logo-mama.png`,
};

const escapeHtml = (value = "") =>
  String(value).replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });

const renderImage = ({ src, alt, width, style = "" }) =>
  `<img src="${src}" alt="${escapeHtml(alt)}" width="${width}" style="display:block; max-width:100%; height:auto; border:0; outline:none; text-decoration:none; ${style}" />`;

// 1. CONFIRMATION NEWSLETTER (Bilingue + Photo)
async function sendConfirmationEmail(email) {
  const { data, error } = await resend.emails.send({
    from: `Mama Esther <${FROM_EMAIL}>`,
    to: email,
    subject: "✅ Confirmation d'inscription / Subscription Confirmation",
    html: `
      <div style="font-family: Arial, sans-serif; text-align: center; background-color: #fdfdfd; padding: 20px;">
        <div style="max-width:600px; margin:0 auto;">
          ${renderImage({
            src: EMAIL_ASSETS.banniere,
            alt: "Bannière Association Mama Esther",
            width: 600,
            style: "width:100%; border-radius:10px; margin:0 auto 20px auto;",
          })}
          <h2 style="color:#007a5e;">Bienvenue chez Mama Esther 💚</h2>
          <p>Merci pour votre inscription à notre newsletter !</p>
          <h2 style="color:#007a5e; margin-top:40px;">Welcome to Mama Esther 💚</h2>
          <p>Thank you for signing up to our newsletter!</p>
          ${renderImage({
            src: EMAIL_ASSETS.photoMama,
            alt: "Présidente Mama Esther",
            width: 150,
            style: "width:150px; margin:30px auto; border-radius:50%;",
          })}
          <p style="font-size:0.95rem;">Nous sommes heureux de vous accueillir dans notre communauté.</p>
          <p style="font-size:0.95rem;">We’re thrilled to welcome you to our community.</p>
          <div style="margin:40px 0;">
            <a href="https://mamaesther.org/don" target="_blank" style="background-color:#fcd116; color:#ce1126; font-weight:bold; padding:12px 24px; border-radius:30px; text-decoration:none; font-size:1rem; display:inline-block;">Faire un don 💚 / Support us 💚</a>
          </div>
          <hr style="margin:30px 0;" />
          ${renderImage({
            src: EMAIL_ASSETS.logoMama,
            alt: "Logo Mama Esther",
            width: 80,
            style: "width:80px; margin:0 auto 10px auto;",
          })}
          <p style="font-size:0.85rem; color:#555;">Association Mama Esther – Ensemble pour le bien / Together for good 💚</p>
        </div>
      </div>
    `,
  });
  if (error) throw error;

  const notification = await resend.emails.send({
    from: `Mama Esther Newsletter <${FROM_EMAIL}>`,
    to: [ADMIN_EMAIL],
    subject: "📥 Nouvelle inscription à la newsletter",
    html: `<p>Nouvel abonné à la newsletter : <strong>${escapeHtml(email)}</strong></p>`,
  });
  if (notification.error) throw notification.error;
  console.log("✉️ Confirmation et notification d'inscription envoyées ! ID:", data.id);
}

// 2. CONFIRMATION CONTACT (Pour le visiteur)
async function sendContactConfirmationEmail(name, email) {
  try {
    const { data, error } = await resend.emails.send({
      from: `Mama Esther <${FROM_EMAIL}>`,
      to: email,
      subject: "✅ Nous avons bien reçu votre message",
      html: `
        <div style="font-family: Arial, sans-serif; text-align: center; background-color: #fdfdfd; padding: 20px;">
          <div style="max-width:600px; margin:0 auto;">
            <h2 style="color:#007a5e;">Bonjour ${escapeHtml(name)} 💚</h2>
            <p>Merci de nous avoir contactés. Nous avons bien reçu votre message et nous reviendrons vers vous dans les plus brefs délais.</p>
            <p>L'équipe Mama Esther vous souhaite une excellente journée.</p>
            <hr style="margin:30px 0;" />
            ${renderImage({
              src: EMAIL_ASSETS.logoMama,
              alt: "Logo Mama Esther",
              width: 80,
              style: "width:80px; margin:0 auto;",
            })}
          </div>
        </div>
      `,
    });

    if (error) throw error;
    console.log("✉️ Mail de confirmation contact envoyé au visiteur ! ID:", data.id);
  } catch (err) {
    console.error("❌ Échec envoi confirmation contact :", err);
  }
}

// 3. NOTIFICATION CONTACT (Pour l'admin)
async function sendContactAdminNotificationEmail({ name, email, subject, message }) {
  try {
    const adminAddress = process.env.ADMIN_EMAIL || "florent.gerard@mamaesther.org";

    const { data, error } = await resend.emails.send({
      from: `Mama Esther Contact <${FROM_EMAIL}>`,
      to: [adminAddress],
      subject: `📬 Nouveau message de ${name} : ${subject}`,
      html: `
        <div style="font-family: Arial, sans-serif; padding: 20px; border: 1px solid #eee; border-radius:10px;">
          <h2 style="color: #007A5E;">💌 Nouveau message reçu</h2>
          <p><strong>Nom :</strong> ${escapeHtml(name)}</p>
          <p><strong>Email :</strong> ${escapeHtml(email)}</p>
          <p><strong>Objet :</strong> ${escapeHtml(subject || "Aucun objet")}</p>
          <p><strong>Message :</strong></p>
          <div style="background-color: #f9f9f9; padding: 15px; border-radius: 8px; border-left: 4px solid #007a5e;">
            ${escapeHtml(message).replace(/\r?\n/g, "<br />")}
          </div>
        </div>
      `,
    });

    if (error) throw error;
    console.log("✉️ Notification contact envoyée à l'admin ! ID:", data.id);
  } catch (err) {
    console.error("❌ Échec notification admin contact :", err);
  }
}

// 4. MERCI POUR LE DON (Pour le donateur)
async function sendDonConfirmationEmail(email, amount) {
  try {
    const { data, error } = await resend.emails.send({
      from: `Association Mama Esther <${FROM_EMAIL}>`,
      to: email,
      subject: "Merci pour votre don 💚 / Thank you for your donation",
      html: `
        <div style="font-family: Arial, sans-serif; text-align: center; background-color: #fdfdfd; padding: 20px;">
          <div style="max-width:600px; margin:0 auto;">
            ${renderImage({
              src: EMAIL_ASSETS.banniere,
              alt: "Bannière Association Mama Esther",
              width: 600,
              style: "width:100%; border-radius:10px; margin:0 auto 20px auto;",
            })}
            <h2 style="color:#007a5e;">🙏 Merci infiniment !</h2>
            <p>Nous avons bien reçu votre don de <strong>${escapeHtml(amount)} €</strong>.</p>
            <p>Grâce à vous, l'association Mama Esther poursuit sa mission d’amour et de solidarité.</p>
            <blockquote style="font-style: italic; background-color: #e6f9ef; padding: 20px; border-radius: 10px; margin: 30px 0; color: #007a5e;">
              “C’est dans les petites attentions que nous bâtissons les plus grands espoirs.”
            </blockquote>
            <hr style="margin:30px 0;" />
            ${renderImage({
              src: EMAIL_ASSETS.logoMama,
              alt: "Logo Mama Esther",
              width: 80,
              style: "width:80px; margin:0 auto 10px auto;",
            })}
            <p style="font-size:0.85rem; color:#555;">Association Mama Esther – Ensemble pour le bien / Together for good 💚</p>
          </div>
        </div>
      `,
    });

    if (error) throw error;
    console.log("✉️ Mail de remerciement don envoyé ! ID:", data.id);
  } catch (err) {
    console.error("❌ Échec envoi remerciement don :", err);
  }
}

// 5. NOTIFICATION DON (Pour l'admin)
async function sendAdminNotificationEmail(email, amount) {
  try {
    const adminAddress = process.env.ADMIN_EMAIL || "florent.gerard@mamaesther.org";

    const { data, error } = await resend.emails.send({
      from: `Système Mama Esther <${FROM_EMAIL}>`,
      to: [adminAddress],
      subject: "📥 Nouveau don reçu",
      html: `
        <div style="font-family: Arial, sans-serif; padding: 20px;">
          <h2 style="color:#007a5e;">💰 Nouveau don enregistré</h2>
          <p><strong>Email du donateur :</strong> ${escapeHtml(email)}</p>
          <p><strong>Montant :</strong> ${escapeHtml(amount)} €</p>
          <p>Vérifiez votre tableau de bord admin pour plus de détails.</p>
        </div>
      `,
    });

    if (error) throw error;
    console.log("✉️ Notification don envoyée à l'admin ! ID:", data.id);
  } catch (err) {
    console.error("❌ Échec notification admin don :", err);
  }
}

// 6. DÉSINSCRIPTION
async function sendUnsubscribeEmail(email, reason = "", comment = "") {
  const { error } = await resend.emails.send({
    from: `Mama Esther <${FROM_EMAIL}>`,
    to: email,
    subject: "Désinscription confirmée",
    html: `
      <div style="text-align: center; font-family: Arial; padding: 20px;">
        <div style="max-width:600px; margin:0 auto;">
          <h2>Désinscription réussie 💚</h2>
          <p>Nous sommes désolés de vous voir partir.</p>
          ${renderImage({
            src: EMAIL_ASSETS.logoMama,
            alt: "Logo Mama Esther",
            width: 80,
            style: "width:80px; margin:20px auto 0 auto;",
          })}
        </div>
      </div>
    `,
  });
  if (error) throw error;

  const safeReason = escapeHtml(reason);
  const safeComment = escapeHtml(comment).replace(/\r?\n/g, "<br />");
  const notification = await resend.emails.send({
    from: `Mama Esther Newsletter <${FROM_EMAIL}>`,
    to: [ADMIN_EMAIL],
    subject: "📤 Nouvelle désinscription de la newsletter",
    html: `
      <div style="font-family: Arial, sans-serif; padding: 20px;">
        <h2>Un abonné s'est désinscrit</h2>
        <p><strong>Email :</strong> ${escapeHtml(email)}</p>
        <p><strong>Raison :</strong> ${safeReason || "Non précisée"}</p>
        <p><strong>Commentaire :</strong></p>
        <div>${safeComment || "Aucun commentaire"}</div>
      </div>
    `,
  });
  if (notification.error) throw notification.error;
  console.log("✉️ Confirmation et notification de désinscription envoyées !");
}

// 7. NEWSLETTER BROADCAST
async function sendNewsletterToSubscriber(email, newsletter) {
  const unsubscribeLink = `https://mamaesther.org/unsubscribe?email=${encodeURIComponent(email)}`;
  try {
    await resend.emails.send({
      from: `Mama Esther Newsletter <${FROM_EMAIL}>`,
      to: email,
      subject: `📰 Mama Esther : ${escapeHtml(newsletter.title.fr)}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #eee; border-radius: 15px; overflow: hidden;">
          <div style="background-color: #007a5e; padding: 20px; text-align: center;">
            ${renderImage({
              src: EMAIL_ASSETS.logoMama,
              alt: "Mama Esther",
              width: 100,
              style: "width:100px; margin:0 auto;",
            })}
          </div>
          <div style="padding: 30px;">
            <h1 style="color: #007a5e; font-size: 24px;">${escapeHtml(newsletter.title.fr)}</h1>
            <p style="color: #555; line-height: 1.6;">${escapeHtml(newsletter.summary.fr)}</p>
            <hr style="margin: 20px 0;" />
            <p style="font-size: 12px; color: #aaa; text-align: center;">
              <a href="${unsubscribeLink}" style="color: #007a5e;">Se désinscrire / Unsubscribe</a>
            </p>
          </div>
        </div>
      `,
    });
  } catch (err) {
    console.error(`❌ Échec newsletter broadcast pour ${email} :`, err);
  }
}

// 8. ALERTE ERREUR
async function sendErrorAlertEmail(error) {
  try {
    const adminAddress = process.env.ADMIN_EMAIL || "florent.gerard@mamaesther.org";

    await resend.emails.send({
      from: `Alerte Système <${FROM_EMAIL}>`,
      to: [adminAddress],
      subject: "🚨 Erreur critique",
      html: `<h2>Erreur survenue</h2><p>${escapeHtml(error.message)}</p><pre>${escapeHtml(error.stack)}</pre>`,
    });
  } catch (err) {
    console.error("❌ Échec mail alerte :", err);
  }
}

export {
  sendConfirmationEmail,
  sendUnsubscribeEmail,
  sendDonConfirmationEmail,
  sendAdminNotificationEmail,
  sendContactConfirmationEmail,
  sendContactAdminNotificationEmail,
  sendErrorAlertEmail,
  sendNewsletterToSubscriber,
};
