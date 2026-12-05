import { supabase } from "./supabaseClient";

export const subscribeToNewsletter = async (email) => {
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { success: false, message: "Veuillez fournir une adresse email valide." };
  }

  try {
    const { data: existingSubscriber } = await supabase.from("subscribers").select("email").eq("email", email).single();

    if (existingSubscriber) {
      return { success: false, message: "Vous êtes déjà inscrit à notre newsletter." };
    }

    const { data, error } = await supabase.from("subscribers").insert([
      {
        email: email,
        status: "active",
        created_at: new Date().toISOString(),
      },
    ]);

    if (error) {
      console.error("Erreur Supabase lors de l'inscription :", error);
      throw new Error(error.message);
    }

    return { success: true, message: "Merci ! Votre inscription est confirmée.", data };
  } catch (err) {
    console.error("Erreur dans subscribeToNewsletter :", err);
    return { success: false, message: err.message || "Une erreur inattendue est survenue lors de l'inscription." };
  }
};

export const unsubscribeNewsletter = async (email, { reason = "", comment = "" } = {}) => {
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { success: false, message: "Veuillez fournir une adresse email valide." };
  }

  try {
    const { data, error } = await supabase
      .from("subscribers")
      .update({
        status: "unsubscribed",
        reason: reason,
        comment: comment,
        unsubscribed_at: new Date().toISOString(),
      })
      .eq("email", email)
      .select();

    if (error) {
      console.error("Erreur Supabase lors de la désinscription :", error);
      throw new Error(error.message);
    }

    return { success: true, message: "Vous avez été désinscrit avec succès.", data };
  } catch (err) {
    console.error("Erreur dans unsubscribeNewsletter :", err);
    return { success: false, message: err.message || "Une erreur inattendue est survenue lors de la désinscription." };
  }
};
