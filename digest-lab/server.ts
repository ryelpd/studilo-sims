import "dotenv/config";
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  Background,
  GoogleGenAI,
  ImageTask,
  ThinkingLevel,
} from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL_NANO_BANANA_3 = "gemini-nano-banana-3";

function getImageBetaClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      apiVersion: "v1beta",
      timeout: 300_000,
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

interface AssetSourceConfig {
  id: string;
  label: string;
  relativePath: string;
  aspectRatio: string;
  defaultLayers: string[];
}

const DECOMPOSABLE_ASSETS: Record<string, AssetSourceConfig> = {
  anatomy_digestive_base: {
    id: "anatomy_digestive_base",
    label: "Anatomi Sistem Pencernaan Lengkap",
    relativePath: "src/assets/images/anatomy_digestive_base_1796974575781.jpg",
    aspectRatio: "3:4",
    defaultLayers: [
      "Layer 0: Clean off-white laboratory backdrop with human upper body silhouette outline only (inpainted empty torso)",
      "Layer 1: Alimentary Canal upper tract — oral cavity, pharynx, esophagus, and J-shaped stomach only",
      "Layer 2: Accessory Digestive Glands — liver, green gallbladder, and golden pancreas only",
      "Layer 3: Lower Alimentary Canal — coiled small intestine, large intestine colon frame, appendix, and rectum only",
    ],
  },
  micro_villi: {
    id: "micro_villi",
    label: "Penampang Mikro Vili Usus Halus",
    relativePath: "src/assets/images/micro_villi_cross_section_1796974569713.jpg",
    aspectRatio: "4:3",
    defaultLayers: [
      "Layer 0: Clean off-white laboratory background and lower muscle base wall only",
      "Layer 1: Finger-like epithelial villi cell lining outer wall only",
      "Layer 2: Red arterial and blue venous capillary blood network inside the villi only",
      "Layer 3: Central golden lacteal lymph vessels and floating nutrient particles in lumen only",
    ],
  },
  micro_stomach: {
    id: "micro_stomach",
    label: "Penampang Dinding Lambung & Rugae",
    relativePath: "src/assets/images/micro_stomach_wall_1796974571652.jpg",
    aspectRatio: "4:3",
    defaultLayers: [
      "Layer 0: Clean off-white background and outer serosa/muscularis base layers only",
      "Layer 1: Tubular gastric mucosal folds (rugae) and epithelial pits only",
      "Layer 2: Translucent protective mucus blanket and acid droplets on top surface only",
      "Layer 3: Submucosa blood capillaries and gland secretory cells only",
    ],
  },
  clinic_gastritis: {
    id: "clinic_gastritis",
    label: "Perbandingan Mukosa Sehat vs Gastritis",
    relativePath: "src/assets/images/clinic_gastritis_ulcer_1796974569081.jpg",
    aspectRatio: "4:3",
    defaultLayers: [
      "Layer 0: Clean off-white laboratory backdrop and vertical divider line only",
      "Layer 1: Left side healthy pink gastric mucosa with intact protective mucus shield only",
      "Layer 2: Right side inflamed red gastritis mucosa and shallow ulcer crater only",
      "Layer 3: Excess gastric acid droplets attacking the ulcerated mucosa only",
    ],
  },
};

const SVG_PRESETS: Record<
  string,
  { label: string; aspectRatio: string; prompt: string }
> = {
  anatomy_full: {
    label: "Diagram Berlapis Saluran & Kelenjar Pencernaan",
    aspectRatio: "3:4",
    prompt:
      "Clean educational flat-vector anatomical diagram of the human digestive system on #F8FAFC background with crisp dark slate outlines and clearly separated vector layers: torso silhouette, alimentary canal (mouth, esophagus, stomach, small intestine, large intestine, rectum), and accessory glands (salivary glands, liver, gallbladder, pancreas). No text labels, classroom textbook clarity.",
  },
  micro_villi: {
    label: "Penampang Mikro Vili Usus Halus (SVG Berlapis)",
    aspectRatio: "4:3",
    prompt:
      "Clean flat-vector scientific cross-section of intestinal villi with separated layers for epithelial border, red-blue capillary network, golden lacteal lymph vessel, and absorbed glucose/amino acid particles. Crisp outlines on light #F8FAFC background, zero text labels.",
  },
  clinic_disorders: {
    label: "Ilustrasi Klinis Mukosa Lambung & Usus",
    aspectRatio: "4:3",
    prompt:
      "Clean flat-vector medical biology diagram showing side-by-side comparison of healthy pink digestive lining vs inflamed irritated lining with mucus layer and acid droplets, clearly separated flat vector layers on #F8FAFC background, zero text labels.",
  },
  enzyme_reaction: {
    label: "Skema Pemotongan Molekul oleh Enzim",
    aspectRatio: "16:9",
    prompt:
      "Clean flat-vector biochemistry educational diagram showing long starch polymer beads being cleaved by teal amylase enzyme Pac-Man icons into simple maltose disaccharide pairs on clean #F8FAFC background, crisp geometric flat vector layers, zero text labels.",
  },
};

function sanitizeSvgMarkup(rawSvg: string): string {
  return rawSvg
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript:/gi, "");
}

function formatApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes("403") || raw.includes("PERMISSION_DENIED") || raw.includes("API_KEY_INVALID")) {
    return {
      status: 403,
      message:
        "Kunci API Gemini belum aktif atau tidak memiliki izin. Silakan periksa Settings > Secrets.",
    };
  }
  if (raw.includes("429") || raw.includes("RESOURCE_EXHAUSTED")) {
    return {
      status: 429,
      message:
        "Kuota Nano Banana 3 sedang penuh (429). Gunakan kunci API berbayar di Settings > Secrets atau coba beberapa saat lagi.",
    };
  }
  return {
    status: 502,
    message: `Permintaan Nano Banana 3 gagal: ${raw.slice(0, 220)}`,
  };
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: "12mb" }));

  app.get("/api/nano-banana/status", (_req, res) => {
    const configured = Boolean(getImageBetaClient());
    res.json({
      configured,
      model: MODEL_NANO_BANANA_3,
      capabilities: [
        "svg_layering",
        "raster_decomposition",
        "transparent_cutout",
      ],
      decomposableAssets: Object.values(DECOMPOSABLE_ASSETS).map((a) => ({
        id: a.id,
        label: a.label,
        aspectRatio: a.aspectRatio,
        layerCount: a.defaultLayers.length,
        layerNames: a.defaultLayers,
      })),
      svgPresets: Object.entries(SVG_PRESETS).map(([id, p]) => ({
        id,
        label: p.label,
        aspectRatio: p.aspectRatio,
      })),
    });
  });

  app.post("/api/nano-banana/layered-svg", async (req, res) => {
    const client = getImageBetaClient();
    if (!client) {
      res.status(400).json({
        error:
          "GEMINI_API_KEY belum dikonfigurasi di server. Atur melalui Settings > Secrets.",
      });
      return;
    }

    const presetId =
      typeof req.body?.presetId === "string" ? req.body.presetId : "anatomy_full";
    const customPrompt =
      typeof req.body?.prompt === "string" ? req.body.prompt.trim() : "";
    const preset = SVG_PRESETS[presetId] ?? SVG_PRESETS.anatomy_full;
    const aspectRatio =
      typeof req.body?.aspectRatio === "string" &&
      ["1:1", "3:4", "4:3", "16:9"].includes(req.body.aspectRatio)
        ? req.body.aspectRatio
        : preset.aspectRatio;

    const finalPrompt =
      customPrompt.length >= 10
        ? `Clean flat-vector educational biology illustration on #F8FAFC background with distinct semantic SVG layers and zero text labels: ${customPrompt}`
        : preset.prompt;

    try {
      const response = await client.models.generateContent({
        model: MODEL_NANO_BANANA_3,
        contents: {
          parts: [{ text: finalPrompt }],
        },
        config: {
          imageConfig: {
            task: ImageTask.SVG_LAYERING,
            aspectRatio,
          },
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.MEDIUM,
          },
        },
      });

      let svgMarkup = "";
      let previewDataUrl = "";
      const notes: string[] = [];

      for (const part of response.candidates?.[0]?.content?.parts ?? []) {
        if (part.thought) continue;
        if (part.inlineData?.data) {
          const mime = part.inlineData.mimeType ?? "";
          if (mime.includes("svg")) {
            svgMarkup = sanitizeSvgMarkup(
              Buffer.from(part.inlineData.data, "base64").toString("utf-8")
            );
          } else if (mime.startsWith("image/")) {
            previewDataUrl = `data:${mime};base64,${part.inlineData.data}`;
          }
        } else if (part.text) {
          notes.push(part.text);
        }
      }

      if (!svgMarkup && !previewDataUrl) {
        res.status(502).json({
          error: "Nano Banana 3 tidak mengembalikan layer SVG pada respons ini.",
        });
        return;
      }

      res.json({
        model: MODEL_NANO_BANANA_3,
        task: "SVG_LAYERING",
        label: customPrompt ? "Ilustrasi Kustom SVG Berlapis" : preset.label,
        aspectRatio,
        svgMarkup,
        previewDataUrl,
        notes: notes.join(" ").trim(),
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post("/api/nano-banana/decompose-layers", async (req, res) => {
    const client = getImageBetaClient();
    if (!client) {
      res.status(400).json({
        error:
          "GEMINI_API_KEY belum dikonfigurasi di server. Atur melalui Settings > Secrets.",
      });
      return;
    }

    const assetKey =
      typeof req.body?.assetKey === "string"
        ? req.body.assetKey
        : "anatomy_digestive_base";
    const asset = DECOMPOSABLE_ASSETS[assetKey];
    if (!asset) {
      res.status(400).json({ error: "Aset ilustrasi yang diminta tidak valid." });
      return;
    }

    const filePath = path.resolve(__dirname, asset.relativePath);
    if (!fs.existsSync(filePath)) {
      res.status(404).json({ error: "Berkas gambar sumber tidak ditemukan di server." });
      return;
    }

    const layerPlan =
      Array.isArray(req.body?.layers) &&
      req.body.layers.length >= 3 &&
      req.body.layers.length <= 6
        ? req.body.layers.map((item: unknown) => String(item).slice(0, 180))
        : asset.defaultLayers;

    const decompositionPrompt = [
      "Decompose this exact scientific illustration into full-canvas aligned layers kept strictly at original coordinates and scale so they stack seamlessly:",
      ...layerPlan.map((desc: string, idx: number) => `${idx}. ${desc}`),
      "Preserve exact proportions, crisp outlines, and pixel registration across all layers.",
    ].join("\n");

    try {
      const base64Image = fs.readFileSync(filePath).toString("base64");
      const response = await client.models.generateContent({
        model: MODEL_NANO_BANANA_3,
        contents: {
          parts: [
            {
              inlineData: {
                data: base64Image,
                mimeType: "image/jpeg",
              },
            },
            { text: decompositionPrompt },
          ],
        },
        config: {
          imageConfig: {
            aspectRatio: asset.aspectRatio,
          },
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.HIGH,
          },
        },
      });

      const layers: Array<{
        index: number;
        name: string;
        mimeType: string;
        dataUrl: string;
        isBackground: boolean;
      }> = [];

      let layerIdx = 0;
      for (const part of response.candidates?.[0]?.content?.parts ?? []) {
        if (part.thought) continue;
        if (part.inlineData?.data) {
          const mime = part.inlineData.mimeType ?? (layerIdx === 0 ? "image/jpeg" : "image/png");
          layers.push({
            index: layerIdx,
            name: layerPlan[layerIdx] ?? `Layer ${layerIdx}`,
            mimeType: mime,
            dataUrl: `data:${mime};base64,${part.inlineData.data}`,
            isBackground: layerIdx === 0,
          });
          layerIdx += 1;
        }
      }

      if (layers.length === 0) {
        res.status(502).json({
          error: "Nano Banana 3 tidak mengembalikan layer raster pada respons ini.",
        });
        return;
      }

      res.json({
        model: MODEL_NANO_BANANA_3,
        task: "RASTER_LAYER_DECOMPOSITION",
        assetId: asset.id,
        label: asset.label,
        aspectRatio: asset.aspectRatio,
        layers,
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post("/api/nano-banana/transparent-asset", async (req, res) => {
    const client = getImageBetaClient();
    if (!client) {
      res.status(400).json({
        error:
          "GEMINI_API_KEY belum dikonfigurasi di server. Atur melalui Settings > Secrets.",
      });
      return;
    }

    const subject =
      typeof req.body?.subject === "string" ? req.body.subject.trim() : "";
    if (subject.length < 3 || subject.length > 200) {
      res.status(400).json({
        error: "Masukkan deskripsi objek makanan atau organ (3–200 karakter).",
      });
      return;
    }

    try {
      const response = await client.models.generateContent({
        model: MODEL_NANO_BANANA_3,
        contents: {
          parts: [
            {
              text: `Clean flat-vector scientific biology icon of ${subject}, crisp dark slate outlines, high-contrast classroom textbook illustration, isolated centered subject, zero text labels.`,
            },
          ],
        },
        config: {
          imageConfig: {
            background: Background.TRANSPARENT,
            aspectRatio: "1:1",
            imageSize: "1K",
          },
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.MINIMAL,
          },
        },
      });

      let dataUrl = "";
      let mimeType = "image/png";
      for (const part of response.candidates?.[0]?.content?.parts ?? []) {
        if (part.thought) continue;
        if (part.inlineData?.data) {
          mimeType = part.inlineData.mimeType ?? "image/png";
          dataUrl = `data:${mimeType};base64,${part.inlineData.data}`;
          break;
        }
      }

      if (!dataUrl) {
        res.status(502).json({
          error: "Nano Banana 3 tidak mengembalikan gambar transparan.",
        });
        return;
      }

      res.json({
        model: MODEL_NANO_BANANA_3,
        background: "TRANSPARENT",
        subject,
        mimeType,
        dataUrl,
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("/{*splat}", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`DigestiLab server running at http://0.0.0.0:${PORT}`);
  });
}

createApp();
