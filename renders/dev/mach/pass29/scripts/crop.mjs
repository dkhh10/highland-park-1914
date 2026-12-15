// Scratch: crop a plate region (plate crop px) and enlarge. node build/pass29/crop.mjs <cam> <u0,v0,u1,v1> <scale> <out>
import sharp from "sharp";
import { readFileSync } from "node:fs";
const [cam, box, sc, out] = process.argv.slice(2);
const c = JSON.parse(readFileSync(`world/cameras/${cam}.json`, "utf8"));
const P = [c.photoFile, c.photoCrop];
const [u0, v0, u1, v1] = box.split(",").map(Number);
await sharp(P[0]).extract({ left: P[1][0] + u0, top: P[1][1] + v0, width: u1 - u0, height: v1 - v0 }).resize({ width: Math.round((u1 - u0) * Number(sc)), kernel: "nearest" }).png().toFile(out);
console.log(out);
