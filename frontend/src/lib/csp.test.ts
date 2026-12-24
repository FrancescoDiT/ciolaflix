import { expect, it } from "vitest";
import { contentSecurityPolicy, streamingOrigin } from "./csp";

const directive = (policy: string, name: string) =>
  policy
    .split("; ")
    .find((entry) => entry.startsWith(`${name} `))
    ?.slice(name.length + 1);

it("without an external player there are no frames, and no page can be put in one", () => {
  const policy = contentSecurityPolicy({ nonce: "n" });
  expect(directive(policy, "frame-src")).toBe("'none'");
  expect(directive(policy, "frame-ancestors")).toBe("'none'");
});

it("the external streaming domain is allowed in frame-src only, and wrong values are left out", () => {
  const policy = contentSecurityPolicy({ nonce: "n", streamingDomain: "player.example.org:443/" });
  expect(directive(policy, "frame-src")).toBe("https://player.example.org");
  expect(directive(policy, "connect-src")).toBe("'self'");

  for (const bad of ["", "https://player.example.org", "player.example.org/path", "a..b.org", "*", "a.org; script-src *"]) {
    expect(streamingOrigin(bad), bad).toBeNull();
  }
  expect(streamingOrigin("player.example.org:8443")).toBe("https://player.example.org:8443");
});
