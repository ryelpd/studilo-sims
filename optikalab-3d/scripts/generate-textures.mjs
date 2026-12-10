import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";

dotenv.config({ path: path.resolve(process.cwd(), "../.env") });

const apiKey = process.env.GOOGLE_AI_STUDIO_KEY || process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.error("Missing GOOGLE_AI_STUDIO_KEY in ../.env");
  process.exit(1);
}

const ai = new GoogleGenAI({
  apiKey,
  httpOptions: { apiVersion: "v1beta", timeout: 180_000 },
});

const RAW_DIR = path.resolve(process.cwd(), "assets-raw/textures");
const FORCE = process.argv.includes("--force");

const TEXTURE_SPECS = [
  {
    name: "eye-iris.png",
    aspectRatio: "1:1",
    prompt:
      "Seamless macro top-down photorealistic human iris texture centered symmetrically in frame, rich hazel-amber and golden-brown radial stroma fibers, dark limbal outer ring, crisp round pure black pupil center, even soft studio scientific lighting, zero glare, zero text.",
  },
  {
    name: "eye-sclera.png",
    aspectRatio: "1:1",
    prompt:
      "Seamless subtle anatomical sclera and choroid tissue material texture, clean pearly off-white fibrous sclera surface with ultra-delicate microscopic capillary hints transitioning softly, flat even lighting, museum-grade medical 3D shader texture, zero text.",
  },
  {
    name: "eye-view-scene.png",
    aspectRatio: "4:3",
    prompt:
      "Crisp, bright daytime outdoor Indonesian school courtyard and green botanical garden view, in the midground stands a wooden easel holding a clean white Snellen visual acuity chart displaying bold black letters 'E F P T O Z' clearly, vibrant green foliage, flowers, clear blue sky, tack-sharp photographic focus.",
  },
  {
    name: "wood-rough.png",
    aspectRatio: "1:1",
    prompt:
      "Seamless natural light oak rough matte wood grain texture, top-down flat even studio lighting, subtle natural wood fiber texture for 3D diffuse physics block material, zero text, zero borders.",
  },
  {
    name: "optical-metal.png",
    aspectRatio: "1:1",
    prompt:
      "Seamless brushed anodized light silver-slate laboratory aluminum metal texture for optical bench rails and precision mounts, fine horizontal micro-grain, flat even lighting, zero text, zero borders.",
  },
];

function extractImageBase64(res) {
  if (res?.steps && Array.isArray(res.steps)) {
    for (const step of res.steps) {
      if (step?.type === "model_output" && Array.isArray(step.content)) {
        for (const block of step.content) {
          if (block?.type === "image" && block.data) return block.data;
        }
      }
    }
  }
  return res?.output_image?.data ?? null;
}

async function generateOne(spec) {
  const outPath = path.join(RAW_DIR, spec.name);
  if (!FORCE && fs.existsSync(outPath) && fs.statSync(outPath).size > 2048) {
    console.log(`[SKIP] ${spec.name}`);
    return;
  }
  fs.mkdirSync(RAW_DIR, { recursive: true });
  console.log(`[GEN] ${spec.name} (${spec.aspectRatio}, 1K)`);

  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await ai.interactions.create({
        model: "gemini-nano-banana-3",
        input: spec.prompt,
        generation_config: { thinking_level: "medium" },
        response_format: {
          type: "image",
          background: "opaque",
          mime_type: "image/png",
          aspect_ratio: spec.aspectRatio,
          image_size: "1K",
        },
      });
      const b64 = extractImageBase64(res);
      if (!b64) throw new Error("No image returned");
      fs.writeFileSync(outPath, Buffer.from(b64, "base64"));
      console.log(`[OK]  ${spec.name}`);
      return;
    } catch (err) {
      console.warn(`[Retry ${attempt}/3] ${spec.name}: ${err?.message || err}`);
      if (attempt === 3) throw err;
      await new Promise((r) => setTimeout(r, 2500 * attempt));
    }
  }
}

async function main() {
  console.log("Generating OptikaLab 3D textures via gemini-nano-banana-3...");
  await Promise.all(TEXTURE_SPECS.map((s) => generateOne(s)));
  console.log("Done generating raw textures.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
