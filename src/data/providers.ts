// Banks and credit unions in Sprout's catalog. Sprout is bank-neutral: no provider pays for placement,
// and the engine ranks every product by fit for THIS user (score, then fees, then published APY).
export type ProviderId = "fnb" | "pnc" | "chase" | "capital-one" | "ally" | "citizens" | "psecu";

export interface Provider {
  id: ProviderId;
  name: string;
  kind: "bank" | "credit_union" | "online_bank";
  // Where a Penn State student can walk in, when the provider's own pages say so. null = none verified.
  nearCampus: string | null;
  url: string;
}

export const PROVIDERS: Record<ProviderId, Provider> = {
  fnb: { id: "fnb", name: "FNB", kind: "bank", nearCampus: "HUB-Robeson Center branch (288 Pollock Road)", url: "https://www.fnb-online.com" },
  pnc: { id: "pnc", name: "PNC", kind: "bank", nearCampus: "HUB-Robeson Center (lower level) and 122 E. College Ave", url: "https://www.pnc.com" },
  chase: { id: "chase", name: "Chase", kind: "bank", nearCampus: null, url: "https://www.chase.com" },
  "capital-one": { id: "capital-one", name: "Capital One", kind: "online_bank", nearCampus: null, url: "https://www.capitalone.com" },
  ally: { id: "ally", name: "Ally", kind: "online_bank", nearCampus: null, url: "https://www.ally.com" },
  citizens: { id: "citizens", name: "Citizens", kind: "bank", nearCampus: null, url: "https://www.citizensbank.com" },
  psecu: { id: "psecu", name: "PSECU", kind: "credit_union", nearCampus: null, url: "https://www.psecu.com" },
};

export const PROVIDER_IDS = Object.keys(PROVIDERS) as ProviderId[];

export const providerName = (id: ProviderId | undefined): string => (id ? PROVIDERS[id].name : "the bank");
