import { Router } from "express";
import path from "path";
import fs from "fs";
import AdmZip from "adm-zip";

const router = Router();

// process.cwd() = /home/runner/workspace/artifacts/api-server when started via pnpm
const EXTENSION_DIR = path.resolve(process.cwd(), "../../extension");

const PLACEHOLDER = "{{BACKEND_URL}}";

function buildExtensionZip(backendUrl: string): Buffer {
  const zip = new AdmZip();

  function addDir(dirPath: string, zipBase: string) {
    const entries = fs.readdirSync(dirPath, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name);
      const zipPath = path.join(zipBase, entry.name);

      if (entry.isDirectory()) {
        addDir(fullPath, zipPath);
      } else {
        const ext = path.extname(entry.name).toLowerCase();
        const textExts = [".js", ".html", ".css", ".json", ".md", ".txt"];

        if (textExts.includes(ext)) {
          let content = fs.readFileSync(fullPath, "utf8");
          content = content.replaceAll(PLACEHOLDER, backendUrl);
          zip.addFile(zipPath, Buffer.from(content, "utf8"));
        } else {
          const buf = fs.readFileSync(fullPath);
          zip.addFile(zipPath, buf);
        }
      }
    }
  }

  addDir(EXTENSION_DIR, "extension");
  return zip.toBuffer();
}

router.get("/extension/download", (req, res): void => {
  try {
    const proto = req.headers["x-forwarded-proto"] ?? req.protocol;
    const host = req.headers["x-forwarded-host"] ?? req.headers.host ?? "";
    const backendUrl = `${proto}://${host}`;

    const zipBuffer = buildExtensionZip(backendUrl);

    res.setHeader("Content-Type", "application/zip");
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="manga-translator-extension.zip"'
    );
    res.setHeader("Content-Length", zipBuffer.length);
    res.send(zipBuffer);
  } catch (err) {
    req.log.error({ err }, "extension download failed");
    res.status(500).json({ success: false, error: "Failed to build extension" });
  }
});

export default router;
