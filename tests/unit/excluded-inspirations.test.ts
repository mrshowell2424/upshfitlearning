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

  it("excludes the other spellings of the same outfit", () => {
    expect(namesExcludedInspiration("EB Teacher")).toBe(true);
    expect(namesExcludedInspiration("Eb Teacher")).toBe(true);
    expect(namesExcludedInspiration("Eb teacher")).toBe(true);
    expect(namesExcludedInspiration("Teaching Middle School ELA")).toBe(true);
    expect(namesExcludedInspiration("teaching middle school ela")).toBe(true);
  });

  it("excludes a bare EB only when that is the whole credit", () => {
    expect(namesExcludedInspiration("EB")).toBe(true);
    expect(namesExcludedInspiration("Eb")).toBe(true);
    expect(namesExcludedInspiration("  EB  ")).toBe(true);
    // Anchored on purpose. A loose two-letter pattern would pull in any
    // future credit that happens to contain a standalone "Eb".
    expect(namesExcludedInspiration("Deb")).toBe(false);
    expect(namesExcludedInspiration("Eb Something Else Entirely")).toBe(false);
  });

  it("still leaves Jessica Mackey alone, which was not asked for", () => {
    expect(namesExcludedInspiration("Jessica Mackey")).toBe(false);
  });

  it("does not fire on a word that merely contains the name", () => {
    expect(namesExcludedInspiration("Webacademics")).toBe(false);
  });
});
