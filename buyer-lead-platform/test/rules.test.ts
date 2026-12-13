import { describe, expect, it } from "vitest";
import { maskPII } from "../src/lib/pipeline/mask";
import { detectLanguage, detectPlace } from "../src/lib/pipeline/geo";
import { classifyByRules, filterPost, parseBudget, detectTimeline } from "../src/lib/pipeline/rules";
import { checkPhone, phoneFromText } from "../src/lib/pipeline/contact";

describe("maskPII", () => {
  it("removes emails, phones, links, handles and names", () => {
    const m = maskPII("My name is Ali Khan, call +971 50 123 4567 or ali@mail.com, see https://x.com/ali @ali_k");
    expect(m).not.toMatch(/Ali Khan|971|ali@mail|https|@ali_k/);
    expect(m).toContain("[PHONE]");
    expect(m).toContain("[EMAIL]");
  });
  it("keeps ordinary numbers like bedrooms and prices", () => {
    expect(maskPII("2 bedroom, budget 900000")).toContain("2 bedroom");
  });
});

describe("filterPost", () => {
  it("drops agents, renters, spam and short posts", () => {
    expect(filterPost("We offer exclusive villas in Dubai, call us now for a viewing today!").reason).toBe("seller_or_agent");
    expect(filterPost("Looking to rent a 2 bedroom apartment in Marina, yearly rent").reason).toBe("renter_only");
    expect(filterPost("Click here to make money with crypto, guaranteed returns for everyone").reason).toBe("spam");
    expect(filterPost("hi").reason).toBe("too_short");
  });
  it("keeps real buyers", () => {
    expect(filterPost("I want to buy a 2 bedroom apartment in Dubai Marina, budget AED 1.5M").drop).toBe(false);
  });
  it("detects buyers in Arabic", () => {
    expect(filterPost("أريد شراء فيلا في دبي ميزانيتي 3 مليون درهم").drop).toBe(false);
  });
});

describe("parseBudget", () => {
  it("handles ranges with shared suffix", () => {
    expect(parseBudget("Budget AED 1.5M - 2M")).toEqual({ min: 1_500_000, max: 2_000_000, currency: "AED" });
  });
  it("handles currency after number", () => {
    expect(parseBudget("budget around 800,000 AED")).toEqual({ min: null, max: 800_000, currency: "AED" });
  });
  it("handles pounds and k", () => {
    expect(parseBudget("between £300k and £450k")).toEqual({ min: 300_000, max: 450_000, currency: "GBP" });
  });
  it("ignores bedrooms and unmarked numbers", () => {
    expect(parseBudget("2 bedroom flat, 3 bathrooms")).toEqual({ min: null, max: null, currency: null });
  });
});

describe("places, language, timeline", () => {
  it("detects market and city", () => {
    expect(detectPlace("want an apartment in Dubai Marina")).toEqual({ country: "AE", city: "Dubai" });
    expect(detectPlace("a flat in London")).toEqual({ country: "GB", city: "London" });
    expect(detectPlace("a woman is selling")).toEqual({ country: null, city: null }); // 'oman' inside 'woman'
  });
  it("detects languages", () => {
    expect(detectLanguage("hello there")).toBe("en");
    expect(detectLanguage("أريد شراء فيلا")).toBe("ar");
    expect(detectLanguage("میں گھر خریدنا چاہتا ہوں")).toBe("ur");
  });
  it("detects timelines", () => {
    expect(detectTimeline("need to move within 3 months")).toBe("within 3 months");
    expect(detectTimeline("buy asap")).toBe("immediately");
  });
});

describe("phones", () => {
  it("validates real numbers and rejects impossible ones", () => {
    expect(checkPhone("+971 50 123 4567").valid).toBe(true);
    expect(checkPhone("+971 50 123 4567").country).toBe("AE");
    expect(checkPhone("+971 11 1").valid).toBe(false);
    expect(checkPhone("0501234567", "AE").e164).toBe("+971501234567");
  });
  it("finds numbers in text", () => {
    expect(phoneFromText("call me on +44 7911 123456 please").e164).toBe("+447911123456");
    const bad = phoneFromText("call +971 11 111 1111");
    expect(bad.valid).toBe(false);
  });
});

describe("classifyByRules", () => {
  it("builds a masked summary and fields", () => {
    const c = classifyByRules("I want to buy a villa in Dubai, budget AED 3M, within 6 months. Call +971501234567");
    expect(c.is_buyer).toBe(true);
    expect(c.property_type).toBe("villa");
    expect(c.market_country).toBe("AE");
    expect(c.budget_max).toBe(3_000_000);
    expect(c.summary).not.toContain("971501234567");
  });
});
