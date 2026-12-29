import { describe, it, expect, vi, beforeEach } from "vitest";
import { donationService } from "../api/services";
import apiClient from "../api/client";

vi.mock("../api/client", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    delete: vi.fn(),
  },
}));

describe("Donation Service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fetches total count correctly", async () => {
    const mockData = { data: { total: 5000 } };
    apiClient.get.mockResolvedValue(mockData);

    const result = await donationService.getCount();
    
    expect(apiClient.get).toHaveBeenCalledWith("/donations/count");
    expect(result.data.total).toBe(5000);
  });

  it("fetches annual data for the default year", async () => {
    const mockData = { data: { total: 1200 } };
    apiClient.get.mockResolvedValue(mockData);

    const result = await donationService.getAnnual();

    expect(apiClient.get).toHaveBeenCalledWith("/donations/annee");
    expect(result.data.total).toBe(1200);
  });

  it("requests the selected year for annual and monthly summaries", async () => {
    apiClient.get.mockResolvedValue({ data: {} });

    await donationService.getAnnual(2026);
    await donationService.getMonthly(2026);

    expect(apiClient.get).toHaveBeenNthCalledWith(1, "/donations/annee", { params: { year: 2026 } });
    expect(apiClient.get).toHaveBeenNthCalledWith(2, "/donations/mois", { params: { year: 2026 } });
  });
});
