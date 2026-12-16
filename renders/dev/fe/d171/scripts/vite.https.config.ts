// D171 E: the project's vite config with HTTPS on the preview server, so a phone on the LAN gets a secure
// context (WebGPU's navigator.gpu is exposed only there). Key and certificate from HP_TLS_DIR (https_preview.sh).
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import base from "../../../../../ui/vite.config.ts";

const dir = process.env.HP_TLS_DIR as string;
if (!dir) throw new Error("HP_TLS_DIR is required (folder with key.pem and cert.pem)");
const https = { key: readFileSync(resolve(dir, "key.pem")), cert: readFileSync(resolve(dir, "cert.pem")) };
export default { ...base, preview: { ...(base as { preview?: object }).preview, https } };
