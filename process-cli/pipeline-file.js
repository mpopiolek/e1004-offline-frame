import fs from "fs";
import path from "path";
import { createCanvas } from "canvas";
import {
  generateThumbnail,
  createPNG,
  createEPDGZ,
} from "@aitjcize/epaper-image-convert";
import { processImagePipeline } from "./utils.js";

export const THUMBNAIL_MAX_DIM = 400;

export function isImageFile(filename) {
  const ext = path.extname(filename).toLowerCase();
  return [
    ".jpg",
    ".jpeg",
    ".png",
    ".gif",
    ".bmp",
    ".webp",
    ".heic",
    ".heif",
  ].includes(ext);
}

function writeBMP(imageData, outputPath) {
  const width = imageData.width;
  const height = imageData.height;
  const data = imageData.data;

  const fileHeaderSize = 14;
  const infoHeaderSize = 40;
  const headerSize = fileHeaderSize + infoHeaderSize;
  const rowSize = Math.floor((width * 3 + 3) / 4) * 4;
  const imageSize = rowSize * height;
  const fileSize = headerSize + imageSize;

  const buffer = Buffer.alloc(fileSize);
  let offset = 0;

  buffer.write("BM", offset);
  offset += 2;
  buffer.writeUInt32LE(fileSize, offset);
  offset += 4;
  buffer.writeUInt32LE(0, offset);
  offset += 4;
  buffer.writeUInt32LE(headerSize, offset);
  offset += 4;

  buffer.writeUInt32LE(infoHeaderSize, offset);
  offset += 4;
  buffer.writeInt32LE(width, offset);
  offset += 4;
  buffer.writeInt32LE(height, offset);
  offset += 4;
  buffer.writeUInt16LE(1, offset);
  offset += 2;
  buffer.writeUInt16LE(24, offset);
  offset += 2;
  buffer.writeUInt32LE(0, offset);
  offset += 4;
  buffer.writeUInt32LE(imageSize, offset);
  offset += 4;
  buffer.writeInt32LE(2835, offset);
  offset += 4;
  buffer.writeInt32LE(2835, offset);
  offset += 4;
  buffer.writeUInt32LE(0, offset);
  offset += 4;
  buffer.writeUInt32LE(0, offset);
  offset += 4;

  for (let y = height - 1; y >= 0; y--) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];

      buffer.writeUInt8(b, offset++);
      buffer.writeUInt8(g, offset++);
      buffer.writeUInt8(r, offset++);
    }

    const padding = rowSize - width * 3;
    for (let i = 0; i < padding; i++) {
      buffer.writeUInt8(0, offset++);
    }
  }

  fs.writeFileSync(outputPath, buffer);
}

export async function processImageFile(
  inputPath,
  outputBmp,
  outputThumb,
  processingOptions,
  devicePalette = null,
) {
  console.log(`Processing: ${inputPath}`);

  const { canvas, originalCanvas } = await processImagePipeline(
    inputPath,
    processingOptions,
    processingOptions.displayWidth,
    processingOptions.displayHeight,
    devicePalette,
    {
      verbose: processingOptions.verbose || true,
      autoOrient: processingOptions.autoOrient || false,
      orientation: processingOptions.orientation || "landscape",
      scaleMode: processingOptions.scaleMode || "cover",
      backgroundColor: processingOptions.backgroundColor || "white",
      usePerceivedOutput: processingOptions.usePerceivedOutput || false,
      grayscale: processingOptions.grayscale || false,
      grayLevels: processingOptions.grayLevels || 16,
    },
  );

  const ctx = canvas.getContext("2d");
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);

  const format = processingOptions.format || "epdgz";
  if (format === "epdgz") {
    console.log(`  Writing EPDGZ: ${outputBmp}`);
    const epdBuffer = await createEPDGZ(canvas, {
      grayscale: processingOptions.grayscale || false,
    });
    fs.writeFileSync(outputBmp, epdBuffer);
  } else if (format === "png") {
    const outputPng = outputBmp.replace(/\.bmp$/, ".png");
    console.log(`  Writing PNG: ${outputPng}`);
    const pngBuffer = await createPNG(canvas);
    fs.writeFileSync(outputPng, pngBuffer);
  } else if (format === "bmp") {
    console.log(`  Writing BMP: ${outputBmp}`);
    writeBMP(imageData, outputBmp);
  } else {
    throw new Error(
      `Unsupported format: ${format}. Use 'epdgz', 'png', or 'bmp'`,
    );
  }

  if (processingOptions.generateThumbnail && outputThumb) {
    console.log(`  Generating thumbnail: ${outputThumb}`);

    const thumbCanvas = generateThumbnail(
      originalCanvas,
      THUMBNAIL_MAX_DIM,
      createCanvas,
    );

    const buffer = thumbCanvas.toBuffer("image/jpeg", { quality: 0.8 });
    fs.writeFileSync(outputThumb, buffer);
  }

  console.log(`Done!`);
}
