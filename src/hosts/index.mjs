// Host adapter registry.
import { createAntigravityHost } from "./antigravity.mjs";
import { createCodexHost } from "./codex.mjs";

export function createDefaultHosts(deps = {}) {
  return [
    createAntigravityHost(deps.antigravity),
    createCodexHost(deps.codex),
  ];
}
