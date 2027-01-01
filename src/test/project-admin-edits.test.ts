import { describe, expect, it } from "vitest";
import { bundledPublicProjects } from "@/data/public-projects";
import { projectHrefForSave, projectPresentation } from "@/lib/studio-projects";

describe("admin edits reach the homepage cards", () => {
  const saved = bundledPublicProjects[0]; // Badminton Clash, a "Web experiences" entry in the snapshot

  it("shows the description saved in admin instead of the snapshot copy", () => {
    expect(projectPresentation({ ...saved, description: "Edited in admin." }).summary).toBe("Edited in admin.");
  });
  it("shows the category chosen in admin and its matching action", () => {
    expect(projectPresentation({ ...saved, category: "Games" })).toMatchObject({ category: "Games", action: "Play" });
    expect(projectPresentation({ ...saved, category: "Objects" })).toMatchObject({ category: "Objects", action: "Explore" });
  });
  it("falls back to the snapshot when a project has no description or category yet", () => {
    expect(projectPresentation({ ...saved, description: " ", category: null })).toMatchObject({ summary: saved.description, category: "Web experiences" });
  });
  it("saves a project without a web address", () => {
    expect(projectHrefForSave("")).toBe("#");
    expect(projectHrefForSave("  ")).toBe("#");
    expect(projectHrefForSave(" https://example.com ")).toBe("https://example.com");
  });
});
