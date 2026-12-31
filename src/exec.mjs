// Safe argument-array subprocess runner (never invokes a shell).
import { spawn } from "node:child_process";

const MAX_OUTPUT_BYTES = 2 * 1024 * 1024;

export function execCommand(command, args = [], options = {}) {
  const {
    cwd,
    env,
    timeoutMs = 120_000,
  } = options;

  return new Promise((resolve, reject) => {
    let settled = false;
    let timedOut = false;
    const stdoutChunks = [];
    const stderrChunks = [];
    let stdoutBytes = 0;
    let stderrBytes = 0;

    const child = spawn(command, args, {
      cwd,
      env: env ? { ...process.env, ...env } : process.env,
      shell: false,
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    });

    const timer = timeoutMs > 0
      ? setTimeout(() => {
          timedOut = true;
          try {
            child.kill("SIGTERM");
          } catch {}
        }, timeoutMs)
      : null;

    child.stdout?.on("data", (chunk) => {
      if (stdoutBytes < MAX_OUTPUT_BYTES) {
        stdoutChunks.push(chunk);
        stdoutBytes += chunk.length;
      }
    });

    child.stderr?.on("data", (chunk) => {
      if (stderrBytes < MAX_OUTPUT_BYTES) {
        stderrChunks.push(chunk);
        stderrBytes += chunk.length;
      }
    });

    child.on("error", (err) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      reject(err);
    });

    child.on("close", (code, signal) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      const stdout = Buffer.concat(stdoutChunks).toString("utf8");
      const stderr = Buffer.concat(stderrChunks).toString("utf8");
      resolve({
        ok: !timedOut && code === 0,
        code: code ?? -1,
        signal: signal ?? null,
        timedOut,
        stdout,
        stderr,
      });
    });
  });
}

export const TRANSIENT_GIT_TLS_RE =
  /schannel|SSL\/TLS|failed to receive handshake|Connection was reset|Recv failure|OpenSSL SSL_connect|gnutls_handshake|unexpected EOF|RPC failed/i;

export async function execWithGitTlsRetry(execImpl, command, args, options = {}) {
  const first = await execImpl(command, args, options);
  if (first.ok) return first;
  const output = `${first.stderr || ""}\n${first.stdout || ""}`;
  if (!TRANSIENT_GIT_TLS_RE.test(output)) return first;

  const baseEnv = options.env || {};
  const retryOpts = {
    ...options,
    env: {
      ...baseEnv,
      GIT_SSL_BACKEND: "openssl",
      GIT_HTTP_VERSION: "HTTP/1.1",
    },
  };
  const second = await execImpl(command, args, retryOpts);
  if (second.ok) return second;

  const secondOutput = `${second.stderr || ""}\n${second.stdout || ""}`;
  if (!TRANSIENT_GIT_TLS_RE.test(secondOutput)) return second;
  return execImpl(command, args, retryOpts);
}

export async function isBinaryAvailable(command, versionArgs = ["--version"]) {
  try {
    const res = await execCommand(command, versionArgs, { timeoutMs: 8_000 });
    return res.ok || res.code === 0 || Boolean((res.stdout + res.stderr).trim());
  } catch (err) {
    if (err?.code === "ENOENT") return false;
    return false;
  }
}

export function extractJson(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed);
  } catch {}
  const firstObj = trimmed.indexOf("{");
  const firstArr = trimmed.indexOf("[");
  const start =
    firstObj >= 0 && firstArr >= 0
      ? Math.min(firstObj, firstArr)
      : Math.max(firstObj, firstArr);
  if (start < 0) return null;
  const candidate = trimmed.slice(start);
  try {
    return JSON.parse(candidate);
  } catch {
    return null;
  }
}
