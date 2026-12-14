import { describe, it, expect } from "vitest";
import { parseInspiredBy } from "@/lib/utils/resources";

/** Flatten to "text|href" pairs so a case reads at a glance. */
const flat = (raw?: string) =>
  parseInspiredBy(raw)?.map((line) =>
    line.map((s) => (s.href ? `${s.text}->${s.href}` : s.text))
  );

describe("parseInspiredBy", () => {
  it("leaves the credit off when nobody is named", () => {
    expect(parseInspiredBy(undefined)).toBeUndefined();
    expect(parseInspiredBy("")).toBeUndefined();
    expect(parseInspiredBy("   ")).toBeUndefined();
    // 2 rows in the sheet read exactly this.
    expect(parseInspiredBy("Unknown")).toBeUndefined();
    expect(parseInspiredBy("#N/A")).toBeUndefined();
    expect(parseInspiredBy("-")).toBeUndefined();
  });

  it("passes a plain name through unlinked", () => {
    expect(flat("Dr. Jennifer Berry")).toEqual([["Dr. Jennifer Berry"]]);
    expect(flat("Jennifer Serravallo")).toEqual([["Jennifer Serravallo"]]);
    expect(flat("Eduprotocols")).toEqual([["Eduprotocols"]]);
  });

  it("links an X handle to the profile", () => {
    expect(flat("@ebacademics")).toEqual([["@ebacademics->https://x.com/ebacademics"]]);
    expect(flat("@mrs_truckman")).toEqual([["@mrs_truckman->https://x.com/mrs_truckman"]]);
  });

  it("keeps the words around a handle", () => {
    expect(flat("Design @historysandoval")).toEqual([
      ["Design", "@historysandoval->https://x.com/historysandoval"],
    ]);
    expect(flat("Flipgrid & Sarah Korte Martin")).toEqual([["Flipgrid & Sarah Korte Martin"]]);
  });

  it("gives a long link a readable label", () => {
    const podcast =
      "https://podcasts.apple.com/us/podcast/the-art-of-analysis-3-visual-tactics-to-teach/id1501352070?i=1000677100767";
    expect(flat(podcast)).toEqual([[`podcasts.apple.com->${podcast}`]]);
    expect(flat("https://www.edugems.ai/")).toEqual([
      ["edugems.ai->https://www.edugems.ai/"],
    ]);
  });

  it("keeps a label sitting in front of a link", () => {
    expect(flat("Copy- https://kami.app/Z4K-XsQ-DQq-iV4")).toEqual([
      ["Copy-", "kami.app->https://kami.app/Z4K-XsQ-DQq-iV4"],
    ]);
  });

  it("unwraps a Google Calendar redirect to the page it points at", () => {
    const wrapped =
      "google.com/url?q=https://www.daveburgessconsulting.com/blog/squiggle-your-way-to-creativity&sa=D&source=calendar";
    expect(flat(wrapped)).toEqual([
      [
        "daveburgessconsulting.com->https://www.daveburgessconsulting.com/blog/squiggle-your-way-to-creativity",
      ],
    ]);
  });

  it("splits a multi-line cell into one credit per line", () => {
    expect(flat("@txtechchick \nCarrie Noyes")).toEqual([
      ["@txtechchick->https://x.com/txtechchick"],
      ["Carrie Noyes"],
    ]);
    expect(
      flat("Choice 1- @historysandoval\nChoice 2- @nadinegilkison \nChoice 3- @nmvisscher")
    ).toEqual([
      ["Choice 1-", "@historysandoval->https://x.com/historysandoval"],
      ["Choice 2-", "@nadinegilkison->https://x.com/nadinegilkison"],
      ["Choice 3-", "@nmvisscher->https://x.com/nmvisscher"],
    ]);
  });

  it("drops a blank or Unknown line but keeps its neighbours", () => {
    expect(flat("@joedale\n\nUnknown\n@nmvisscher")).toEqual([
      ["@joedale->https://x.com/joedale"],
      ["@nmvisscher->https://x.com/nmvisscher"],
    ]);
  });

  it("does not swallow an email address as a handle", () => {
    const out = flat("Reach me at name@example.com");
    expect(out?.[0]?.some((s) => s.includes("->https://x.com/example"))).toBe(false);
  });
});
