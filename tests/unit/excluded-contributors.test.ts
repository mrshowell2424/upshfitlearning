import { describe, it, expect } from "vitest";
import { namesExcludedContributor } from "@/lib/utils/resources";

/**
 * Column layout of the published sheet, as the loader reads it.
 * 6 is the summary (the original social caption), which is prose and so is
 * deliberately not matched against.
 */
function row(overrides: Record<number, string>): string[] {
  const cells = new Array(15).fill("");
  cells[2] = "Behavior Bingo";
  cells[3] = "Classroom Management";
  cells[7] = "Free";
  for (const [i, v] of Object.entries(overrides)) cells[Number(i)] = v;
  return cells;
}

describe("namesExcludedContributor", () => {
  it("passes an ordinary row through", () => {
    expect(namesExcludedContributor(row({ 14: "@mrshowell24" }))).toBe(false);
  });

  it("catches the name in the Created By credit", () => {
    expect(namesExcludedContributor(row({ 14: "Monica Reyes" }))).toBe(true);
    expect(namesExcludedContributor(row({ 14: "@mrshowell24\n@monica_t" }))).toBe(true);
  });

  it("ignores the Inspired By credit, which names outside educators", () => {
    // Column M credits whoever the idea came from on a row that is otherwise
    // ours. 519 rows carry one and all of them are published, so a name there
    // is a credit to print, not a reason to drop the row.
    expect(namesExcludedContributor(row({ 12: "Monica Genta" }))).toBe(false);
    expect(namesExcludedContributor(row({ 12: "Design @monica_t" }))).toBe(false);
  });

  it("still drops the row when the access column carries the marker", () => {
    // How the three Monica Genta rows are actually marked in the sheet: the
    // exclusion goes in column H, next to "Edutopia", while column M keeps
    // the credit.
    expect(namesExcludedContributor(row({ 7: "Monica", 12: "Monica Genta" }))).toBe(true);
  });

  it("catches the name in the title, the access column or a link", () => {
    expect(namesExcludedContributor(row({ 2: "Monica's Sorting Mats" }))).toBe(true);
    expect(namesExcludedContributor(row({ 7: "Monica" }))).toBe(true);
    expect(namesExcludedContributor(row({ 5: "https://monicateaches.com/mats" }))).toBe(true);
  });

  it("is case insensitive", () => {
    expect(namesExcludedContributor(row({ 14: "MONICA" }))).toBe(true);
    expect(namesExcludedContributor(row({ 14: "monica" }))).toBe(true);
  });

  it("does not fire on a word that merely contains the name", () => {
    expect(namesExcludedContributor(row({ 2: "Harmonica Warm-Ups" }))).toBe(false);
    expect(namesExcludedContributor(row({ 3: "harmonica" }))).toBe(false);
  });

  it("ignores the summary, which is prose and carries Friends jokes", () => {
    const friends = row({
      2: "The One Where They Discover the Kami App",
      6: "drawing inspiration from Monica's attention to detail in her recipes",
    });
    expect(namesExcludedContributor(friends)).toBe(false);
  });

  it("tolerates short and ragged rows", () => {
    expect(namesExcludedContributor([])).toBe(false);
    expect(namesExcludedContributor(["", undefined, "Monica"])).toBe(true);
  });
});
