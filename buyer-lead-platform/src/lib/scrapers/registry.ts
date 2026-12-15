import aqarcity from "./sites/aqarcity";
import cunninghamCountry from "./sites/cunningham-country";
import dealAppSaudi from "./sites/deal-app-saudi";
import distressAe from "./sites/distress-ae";
import findyway from "./sites/findyway";
import gumtreeUk from "./sites/gumtree-uk";
import hommits from "./sites/hommits";
import preloved from "./sites/preloved";
import propertyFinderQatar from "./sites/property-finder-qatar";
import propertyFinderUae from "./sites/property-finder-uae";
import qatarLiving from "./sites/qatar-living";
import rightmove from "./sites/rightmove";
import thibrh from "./sites/thibrh";
import titleSales from "./sites/title-sales";
import type { SiteAdapter } from "./types";

export const ADAPTERS: SiteAdapter[] = [
  findyway, distressAe, aqarcity, thibrh, dealAppSaudi, qatarLiving, cunninghamCountry, preloved, hommits, titleSales,
  propertyFinderUae, propertyFinderQatar, gumtreeUk, rightmove,
];

export const getAdapter = (slug: string) => ADAPTERS.find((a) => a.slug === slug) ?? null;
export const enabledAdapters = () => ADAPTERS.filter((a) => a.enabled);
