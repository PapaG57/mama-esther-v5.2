import apiClient from "./client";
import { subscribeToNewsletter, unsubscribeNewsletter } from "../lib/supabaseNewsletter";

export const adminService = {
  login: (credentials) => apiClient.post("/admin/login", credentials),
  register: (data) => apiClient.post("/admin/register", data),
  getDons: () => apiClient.get("/admin/dons"),
  deleteDon: (id) => apiClient.delete(`/admin/dons/${id}`),
  addManualDonation: (data) => apiClient.post("/donations/manual", data),
  changeCredentials: (data) => apiClient.put("/admin/change-credentials", data),
};

export const donationService = {
  getCount: () => apiClient.get("/donations/count"),
  getAnnual: (year) => year === undefined
    ? apiClient.get("/donations/annee")
    : apiClient.get("/donations/annee", { params: { year } }),
  getMonthly: (year) => year === undefined
    ? apiClient.get("/donations/mois")
    : apiClient.get("/donations/mois", { params: { year } }),
  getDonorsCount: (year) => year === undefined
    ? apiClient.get("/donations/donors/count")
    : apiClient.get("/donations/donors/count", { params: { year } }),
  getYears: () => apiClient.get("/donations/years"),
};

export const newsletterService = {
  subscribe: async (data) => {
    const email = typeof data === "object" ? data.email : data;
    const result = await subscribeToNewsletter(email);

    if (result.success === true) {
      apiClient.post("/newsletter-relay/subscribe", { email }).catch((error) => {
        console.warn("Échec de la notification du relais newsletter (subscribe) :", error);
      });
    }

    return result;
  },
  unsubscribe: async (email, { reason = "", comment = "" } = {}) => {
    const result = await unsubscribeNewsletter(email, { reason, comment });

    if (result.success === true) {
      apiClient.post("/newsletter-relay/unsubscribe", { email, reason, comment }).catch((error) => {
        console.warn("Échec de la notification du relais newsletter (unsubscribe) :", error);
      });
    }

    return result;
  },

  // Nouveaux services dynamiques
  getAll: () => apiClient.get("/newsletters"),
  getById: (id) => apiClient.get(`/newsletters/${id}`),
  create: (data) => apiClient.post("/newsletters", data),
  update: (id, data) => apiClient.put(`/newsletters/${id}`, data),
  delete: (id) => apiClient.delete(`/newsletters/${id}`),
  broadcast: (id) => apiClient.post(`/newsletters/${id}/broadcast`),
  previewPdf: (draft) => apiClient.post("/newsletters/preview-pdf", draft, { responseType: "blob" }),
  aiGenerate: (prompt, action) => apiClient.post("/newsletters/ai-generate", { prompt, action }),
  uploadPdf: (id, formData) =>
    apiClient.post(`/newsletters/${id}/upload-pdf`, formData, {
      headers: { "Content-Type": "multipart/form-data" },
    }),
  uploadImage: (formData) =>
    apiClient.post("/upload-image", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    }),
};

export const contactService = {
  sendMessage: (data) => apiClient.post("/contact", data),
};
