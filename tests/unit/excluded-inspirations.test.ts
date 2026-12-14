import { describe, it, expect } from "vitest";
import { namesExcludedInspiration } from "@/lib/utils/resources";

describe("namesExcludedInspiration", () => {
  it("excludes the handle, which is how 19 rows are credited", () => {
    expect(namesExcludedInspiration("@ebacademics")).toBe(true);
    expect(namesExcludedInspiration("@EBAcademics")).toBe(true);
  });

  it("excludes the same name written without the handle", () => {
    // One row reads exactly this.
    expect(namesExcludedInspiration("EB academics")).toBe(true);
    expect(namesExcludedInspiration("EBAcademics")).toBe(true);
  });

  it("excludes the row when the credit is one of several", () => {
    expect(namesExcludedInspiration("@ebacademics\nCarrie Noyes")).toBe(true);
    expect(namesExcludedInspiration("Design @ebacademics")).toBe(true);
  });

  it("leaves every other credit alone", () => {
    expect(namesExcludedInspiration(undefined)).toBe(false);
    expect(namesExcludedInspiration("")).toBe(false);
    expect(namesExcludedInspiration("@mrs_truckman")).toBe(false);
    expect(namesExcludedInspiration("Catlin Tucker")).toBe(false);
    expect(namesExcludedInspiration("Eduprotocols")).toBe(false);
    expect(namesExcludedInspiration("https://www.edugems.ai/")).toBe(false);
  });

  it("does not reach the spellings that were not asked for", () => {
    // These are probably the same outfit, but they are a different string and
    // excluding them is Stephanie's call, not an inference made here.
    expect(namesExcludedInspiration("EB Teacher")).toBe(false);
    expect(namesExcludedInspiration("Teaching Middle School ELA")).toBe(false);
    expect(namesExcludedInspiration("EB")).toBe(false);
  });

  it("does not fire on a word that merely contains the name", () => {
    expect(namesExcludedInspiration("Webacademics")).toBe(false);
  });
});
