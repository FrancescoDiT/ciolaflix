import { expect, it } from "vitest";
import { contentSecurityPolicy, streamingOrigin } from "./csp";

const directive = (policy: string, name: string) =>
  policy
    .split("; ")
    .find((entry) => entry.startsWith(`${name} `))
    ?.slice(name.length + 1);

it("frames can only show this site, whatever the media origins are", () => {
  expect(directive(contentSecurityPolicy({ nonce: "n" }), "frame-src")).toBe("'self'");
  const policy = contentSecurityPolicy({ nonce: "n", mediaOrigins: "https://media.example.org", canBeFramed: true });
  expect(directive(policy, "frame-src")).toBe("'self'");
});

it("the external streaming domain is allowed in frame-src only, and wrong values are left out", () => {
  const policy = contentSecurityPolicy({ nonce: "n", streamingDomain: "player.example.org:443/" });
  expect(directive(policy, "frame-src")).toBe("'self' https://player.example.org");
  expect(directive(policy, "media-src")).toBe("'self' blob:");
  expect(directive(policy, "connect-src")).toBe("'self'");

  for (const bad of ["", "https://player.example.org", "player.example.org/path", "a..b.org", "*", "a.org; script-src *"]) {
    expect(streamingOrigin(bad), bad).toBeNull();
  }
  expect(streamingOrigin("player.example.org:8443")).toBe("https://player.example.org:8443");
});

it("only this site can frame a page, and only when asked", () => {
  expect(directive(contentSecurityPolicy({ nonce: "n" }), "frame-ancestors")).toBe("'none'");
  expect(directive(contentSecurityPolicy({ nonce: "n", canBeFramed: true }), "frame-ancestors")).toBe("'self'");
});

it("a media origin can end with a slash, as in the address bar", () => {
  const policy = contentSecurityPolicy({ nonce: "n", mediaOrigins: "https://media.example.org/ https://media.example.org:8443" });
  expect(directive(policy, "media-src")).toBe("'self' blob: https://media.example.org https://media.example.org:8443");
});

it("media origins apply to files only, and wrong values are left out", () => {
  const policy = contentSecurityPolicy({ nonce: "n", mediaOrigins: "https://media.example.org *; script-src https://x.example/path" });
  expect(directive(policy, "media-src")).toBe("'self' blob: https://media.example.org");
  expect(directive(policy, "connect-src")).toBe("'self' https://media.example.org");
  expect(directive(policy, "script-src")).toBe("'self' 'nonce-n' 'strict-dynamic'");
});
