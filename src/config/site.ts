/**
 * Your details for the landing page. This is the only file you need to
 * edit before deploying.
 */
export const site = {
  /** Shown in the top-left corner, the intro and the footer. */
  name: "Sidak Sethi",
  /** What this was built for, finishing the sentence "I built this as ..." */
  builtFor: "a full-stack take-home assignment",
  /**
   * Either a full URL (Google Drive, Notion...) or a path to a file in
   * /public, e.g. put your PDF at public/resume.pdf and use "/resume.pdf".
   */
  resumeUrl: "https://example.com/your-resume.pdf",
  portfolioUrl: "https://example.com",
  repoUrl: "https://github.com/sidak-sethi/reviewer",
  /** Optional. Leave empty to hide it from the footer. */
  email: "",
} as const;
