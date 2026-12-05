import { supabase } from "./supabaseClient";

export const subscribeToNewsletter = async (email) => {
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { success: false, message: "Veuillez fournir une adresse email valide." };
  }

  try {
    // Vérifier si l'email existe déjà
    const { data: existingSubscriber, error: selectError } = await supabase.from("subscribers").select("email").eq("email", email).single();

    if (existingSubscriber) {
      return { success: false, message: "Vous êtes déjà inscrit à notre newsletter." };
    }

    // Insérer le nouvel abonné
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
