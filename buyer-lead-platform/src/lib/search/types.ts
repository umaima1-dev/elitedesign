export interface SearchQuery {
  query: string;
  includeDomains: string[];
  maxResults: number;
  days: number;
}
export interface SearchHit {
  url: string;
  title: string | null;
  content: string;
  publishedAt: string | null;
}
export interface SearchProvider {
  name: "tavily" | "exa" | "apify";
  search(q: SearchQuery): Promise<SearchHit[]>;
}
