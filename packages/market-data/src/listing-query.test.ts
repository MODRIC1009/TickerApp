import { expect, it } from "vitest";
import { openFigiQuery } from "./listing-query";
it("normalizes only venue-scoped aliases and explicit minor-unit currencies", () => {
  expect(openFigiQuery({ ticker: "0700", mic: "XHKG", currency: "HKD" }).idValue).toBe("700");
  expect(openFigiQuery({ ticker: "005930", mic: "XKRX", currency: "KRW" }).idValue).toBe("005930");
  expect(openFigiQuery({ ticker: "D05", mic: "XSES", currency: "SGD" }).idValue).toBe("DBS");
  expect(openFigiQuery({ ticker: "D05", mic: "XNAS", currency: "USD" }).idValue).toBe("D05");
  expect(openFigiQuery({ ticker: "SHEL", mic: "XLON", currency: "GBX" }).currency).toBe("GBp");
  expect(openFigiQuery({ ticker: "SHEL", mic: "XLON", currency: "GBP" }).currency).toBe("GBP");
  expect(openFigiQuery({ ticker: "NPN", mic: "XJSE", currency: "ZAC" }).currency).toBe("ZAr");
});
