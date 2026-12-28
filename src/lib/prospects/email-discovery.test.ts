import { describe, it, expect } from "vitest";
import { extractEmail } from "./email-discovery";

describe("extractEmail", () => {
  it("prefers a mailto: link over any plain-text email", () => {
    const html = `
      <body>
        <p>Reach us at hello@example.com for general questions.</p>
        <a href="mailto:contact@realbusiness.com">Email us</a>
      </body>
    `;
    expect(extractEmail(html)).toBe("contact@realbusiness.com");
  });

  it("strips query params (subject/body) off a mailto: link", () => {
    const html = `<a href="mailto:sales@realbusiness.com?subject=Hello%20there&body=Hi">Email</a>`;
    expect(extractEmail(html)).toBe("sales@realbusiness.com");
  });

  it("falls back to a plain-text email in the visible body when there's no mailto: link", () => {
    const html = `<body><p>Questions? Contact owner@smallbiz.co anytime.</p></body>`;
    expect(extractEmail(html)).toBe("owner@smallbiz.co");
  });

  it("does not pick up a retina image filename that only appears in an attribute", () => {
    const html = `<body><img src="logo@2x.png" alt="logo"><p>No contact info here.</p></body>`;
    expect(extractEmail(html)).toBeNull();
  });

  it("returns null when there's no email anywhere", () => {
    const html = `<body><h1>Welcome to our site</h1><p>We sell widgets.</p></body>`;
    expect(extractEmail(html)).toBeNull();
  });
});
