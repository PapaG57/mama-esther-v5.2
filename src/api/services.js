import apiClient from "./client";
import { subscribeToNewsletter, unsubscribeNewsletter } from "../lib/supabaseNewsletter";

export const adminService = {
  login: (credentials) => apiClient.post("/admin/login", credentials),
  register: (data) => apiClient.post("/admin/register", data),
  getDons: () => apiClient.get("/admin/dons"),
  updateDon: (id, data) => apiClient.put(`/admin/dons/${id}`, data),
  deleteDon: (id) => apiClient.delete(`/admin/dons/${id}`),

  addManualDonation: (data) => apiClient.post("/admin/manual-donation", data),
  getAllocation: (year) => apiClient.get(`/donations/allocations/${year}`),
  updateAllocation: (year, textOrData, allocations) => {
    const data = textOrData && typeof textOrData === "object"
      ? textOrData
      : { ...(textOrData === undefined ? {} : { text: textOrData }), ...(allocations === undefined ? {} : { allocations }) };
    return apiClient.put(`/admin/donations/allocations/${year}`, data);
  },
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
  getAllocation: (year) => apiClient.get(`/donations/allocations/${year}`),
  getAnnualReport: (year) => apiClient.get(`/donations/report/${year}/pdf`, { responseType: "blob" }),
  getYears: async () => {
    const parisYear = Number(new Intl.DateTimeFormat("en", {
      timeZone: "Europe/Paris", year: "numeric",
    }).format(new Date()));
    try {
      const response = await apiClient.get("/donations/years");
      const rawYears = Array.isArray(response.data?.years) ? response.data.years : [];
      const years = rawYears.map(Number).filter((year) => Number.isInteger(year) && year > 0);
      return { ...response, data: { years: [...new Set([parisYear, ...years])].sort((a, b) => b - a) } };
    } catch (error) {
      console.warn("Impossible de charger les années de dons, repli sur l'année courante :", error);
      return { data: { years: [parisYear] } };
    }
  },
  getSummary: async (year) => {
    const emptySummary = {
      year,
      total: 0,
      donationsCount: 0,
      donorsCount: 0,
      donsParMois: ["Jan", "Fév", "Mar", "Avr", "Mai", "Juin", "Juil", "Août", "Sept", "Oct", "Nov", "Déc"]
        .map((month) => ({ month, total: 0 })),
      tranches: ["< 20€", "20–50€", "50–100€", "> 100€"]
        .map((tranche) => ({ tranche, donationsCount: 0 })),
    };
    try {
      const response = await apiClient.get("/donations/summary", { params: { year } });
      const data = response.data || {};
      return {
        ...response,
        data: {
          ...emptySummary,
          ...data,
          year: Number(data.year) || year,
          total: Number(data.total) || 0,
          donationsCount: Number(data.donationsCount) || 0,
          donorsCount: Number(data.donorsCount) || Number(data.donationsCount) || 0,
          donsParMois: Array.isArray(data.donsParMois) ? data.donsParMois : emptySummary.donsParMois,
          tranches: Array.isArray(data.tranches) ? data.tranches : emptySummary.tranches,
        },
      };
    } catch (error) {
      console.warn(`Impossible de charger le bilan des dons ${year}, affichage de valeurs neutres :`, error);
      return { data: emptySummary };
    }
  },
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
