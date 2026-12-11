export interface ApiKeyContext {
  id: string;
  name: string;
  quotaPerMinute: number;
  quotaTotal: number;
  usedTotal: number;
}

export interface ApiKeyRequestLike {
  apiKey?: ApiKeyContext;
}
