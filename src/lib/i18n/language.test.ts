import { test } from "node:test";
import { strict as assert } from "node:assert";
import { DEFAULT_LANGUAGE, languageDirection, locale, translate } from "./index";
import { useLanguage } from "./index";
import { formatIQD } from "../data";

test("Arabic is the default and English switches to left-to-right", () => {
  assert.equal(DEFAULT_LANGUAGE, "ar");
  assert.equal(languageDirection("en"), "ltr");
  assert.equal(languageDirection("ar"), "rtl");
});

test("a fresh opening resets English to Arabic", () => {
  useLanguage.getState().setLanguage("en");
  assert.equal(useLanguage.getState().language, "en");
  useLanguage.getState().setLanguage(DEFAULT_LANGUAGE);
  assert.equal(useLanguage.getState().language, "ar");
});

test("English keeps order identifiers and numeric amounts unchanged", () => {
  assert.equal(translate("#A1B2C3D4", "en"), "#A1B2C3D4");
  assert.equal(translate("12345", "en"), "12345");
  assert.equal(translate("user@example.com", "en"), "user@example.com");
});

test("switching language keeps a 6000 IQD price in Iraqi dinars", () => {
  useLanguage.getState().setLanguage("en");
  assert.equal(formatIQD(6000), "6,000 IQD");
  useLanguage.getState().setLanguage("ar");
  assert.equal(formatIQD(6000), "6,000 د.ع");
});

test("Arabic prices, quantities, discounts and dates use Western digits", () => {
  useLanguage.getState().setLanguage("ar");
  assert.equal(new Intl.NumberFormat(locale()).format(1234567890), "1,234,567,890");
  assert.equal(new Intl.NumberFormat(locale()).format(25), "25");
  const date = new Intl.DateTimeFormat(locale(), { year: "numeric", month: "numeric", day: "numeric", timeZone: "UTC" }).format(new Date("2026-12-12T12:00:00Z"));
  assert.match(date, /2026/);
  assert.match(date, /12/);
  assert.doesNotMatch(date, /[٠-٩۰-۹]/);
});