import {
  getPreset,
  getDefaultParams,
  getPresetNames,
} from "@aitjcize/epaper-image-convert";

const DEFAULT_PARAMS = {
  ...getDefaultParams(),
};

/**
 * Fill commander `options` with preset / library defaults (mutates options).
 * @returns {{ presetParams: object, presetName: string }}
 */
export function applyPresetDefaults(options, presetName = "balanced") {
  const presetParams = getPreset(presetName) || {};

  const setIfNotDefined = (key, value) => {
    if (options[key] === undefined && value !== undefined) {
      options[key] = value;
    }
  };

  setIfNotDefined("exposure", presetParams.exposure);
  setIfNotDefined("saturation", presetParams.saturation);
  setIfNotDefined("toneMode", presetParams.toneMode);
  setIfNotDefined("contrast", presetParams.contrast);
  setIfNotDefined("scurveStrength", presetParams.strength);
  setIfNotDefined("scurveShadow", presetParams.shadowBoost);
  setIfNotDefined("scurveHighlight", presetParams.highlightCompress);
  setIfNotDefined("scurveMidpoint", presetParams.midpoint);
  setIfNotDefined("colorMethod", presetParams.colorMethod);
  setIfNotDefined("ditherAlgorithm", presetParams.ditherAlgorithm);
  setIfNotDefined("compressDynamicRange", presetParams.compressDynamicRange);

  const libraryDefaults = getDefaultParams();
  setIfNotDefined("exposure", libraryDefaults.exposure);
  setIfNotDefined("saturation", libraryDefaults.saturation);
  setIfNotDefined("toneMode", libraryDefaults.toneMode);
  setIfNotDefined("contrast", libraryDefaults.contrast);
  setIfNotDefined("scurveStrength", libraryDefaults.strength);
  setIfNotDefined("scurveShadow", libraryDefaults.shadowBoost);
  setIfNotDefined("scurveHighlight", libraryDefaults.highlightCompress);
  setIfNotDefined("scurveMidpoint", libraryDefaults.midpoint);
  setIfNotDefined("colorMethod", libraryDefaults.colorMethod);
  setIfNotDefined("ditherAlgorithm", libraryDefaults.ditherAlgorithm);
  setIfNotDefined("compressDynamicRange", libraryDefaults.compressDynamicRange);

  return { presetParams, presetName };
}

/**
 * Build pipeline options from resolved commander options.
 * @param {object} options Commander options (after applyPresetDefaults)
 * @param {object|null} deviceSettings From device or device-config file
 * @param {object} presetParams From applyPresetDefaults
 */
export function buildProcessOptions(options, deviceSettings, presetParams) {
  if (deviceSettings) {
    return {
      generateThumbnail: true,
      exposure: deviceSettings.exposure,
      saturation: deviceSettings.saturation,
      toneMode: deviceSettings.toneMode,
      contrast: deviceSettings.contrast,
      strength: deviceSettings.strength,
      shadowBoost: deviceSettings.shadowBoost,
      highlightCompress: deviceSettings.highlightCompress,
      midpoint: deviceSettings.midpoint,
      colorMethod: deviceSettings.colorMethod,
      usePerceivedOutput: options.usePerceivedOutput || false,
      ditherAlgorithm:
        deviceSettings.ditherAlgorithm || options.ditherAlgorithm,
      compressDynamicRange: deviceSettings.compressDynamicRange,
      displayWidth: options.displayWidth,
      displayHeight: options.displayHeight,
      format: options.format,
      autoOrient: options.autoOrient || false,
      orientation: options.orientation || "landscape",
      scaleMode: deviceSettings.scaleMode || options.scaleMode || "cover",
      backgroundColor:
        deviceSettings.backgroundColor || options.backgroundColor || "white",
      grayscale: options.grayscale || false,
      grayLevels: options.grayLevels || 16,
    };
  }

  return {
    generateThumbnail: true,
    exposure:
      options.exposure ?? presetParams?.exposure ?? DEFAULT_PARAMS.exposure,
    saturation:
      options.saturation ??
      presetParams?.saturation ??
      DEFAULT_PARAMS.saturation,
    toneMode:
      options.toneMode ?? presetParams?.toneMode ?? DEFAULT_PARAMS.toneMode,
    contrast:
      options.contrast ?? presetParams?.contrast ?? DEFAULT_PARAMS.contrast,
    strength:
      options.scurveStrength ??
      presetParams?.strength ??
      DEFAULT_PARAMS.strength,
    shadowBoost:
      options.scurveShadow ??
      presetParams?.shadowBoost ??
      DEFAULT_PARAMS.shadowBoost,
    highlightCompress:
      options.scurveHighlight ??
      presetParams?.highlightCompress ??
      DEFAULT_PARAMS.highlightCompress,
    midpoint:
      options.scurveMidpoint ??
      presetParams?.midpoint ??
      DEFAULT_PARAMS.midpoint,
    colorMethod:
      options.colorMethod ??
      presetParams?.colorMethod ??
      DEFAULT_PARAMS.colorMethod,
    usePerceivedOutput: options.usePerceivedOutput ?? false,
    ditherAlgorithm:
      options.ditherAlgorithm ??
      presetParams?.ditherAlgorithm ??
      DEFAULT_PARAMS.ditherAlgorithm,
    compressDynamicRange:
      options.compressDynamicRange ??
      presetParams?.compressDynamicRange ??
      DEFAULT_PARAMS.compressDynamicRange,
    displayWidth: options.displayWidth,
    displayHeight: options.displayHeight,
    format: options.format,
    autoOrient: options.autoOrient || false,
    orientation: options.orientation || "landscape",
    scaleMode: options.scaleMode || "cover",
    backgroundColor: options.backgroundColor || "white",
    grayscale: options.grayscale || false,
    grayLevels: options.grayLevels || 16,
  };
}

/**
 * Attach shared image-processing flags to a Commander command.
 * Used by `sync` (no --upload / --serve / --host).
 */
export function addProcessingCliOptions(
  cmd,
  { defaultWidth = 800, defaultHeight = 480 } = {},
) {
  return cmd
    .option("-v, --verbose", "Enable verbose logging")
    .option("--format <format>", "Output format: epdgz, png, or bmp", "epdgz")
    .option(
      "--grayscale",
      "Pack output as grayscale (GC16 / IT8951 panels, or 4-gray with --gray-levels 4)",
    )
    .option(
      "--gray-levels <n>",
      "With --grayscale: number of gray levels the panel shows (16, or 4 for a 4-gray panel)",
      (v) => parseInt(v, 10),
    )
    .option(
      "--preset <name>",
      `Processing preset: ${getPresetNames().join(", ")} `,
      "balanced",
    )
    .option(
      "--exposure <value>",
      "Exposure multiplier (0.5-2.0, 1.0=normal)",
      parseFloat,
    )
    .option(
      "--saturation <value>",
      "Saturation multiplier (0.5-2.0, 1.0=normal)",
      parseFloat,
    )
    .option("--tone-mode <mode>", "Tone mapping mode: scurve or contrast")
    .option(
      "--contrast <value>",
      "Contrast multiplier for simple mode (0.5-2.0, 1.0=normal)",
      parseFloat,
    )
    .option(
      "--scurve-strength <value>",
      "S-curve overall strength (0.0-1.0)",
      parseFloat,
    )
    .option(
      "--scurve-shadow <value>",
      "S-curve shadow boost (0.0-1.0)",
      parseFloat,
    )
    .option(
      "--scurve-highlight <value>",
      "S-curve highlight compress (0.5-5.0)",
      parseFloat,
    )
    .option(
      "--scurve-midpoint <value>",
      "S-curve midpoint (0.3-0.7)",
      parseFloat,
    )
    .option("--color-method <method>", "Color matching: rgb or lab")
    .option(
      "--use-perceived-output",
      "Use perceived (measured) palette colors in output for realistic preview",
    )
    .option(
      "--dither-algorithm <algorithm>",
      "Dithering algorithm: floyd-steinberg, stucki, burkes, or sierra",
    )
    .option(
      "--auto-orient",
      "Auto-rotate images to match target display orientation",
    )
    .option(
      "--orientation <mode>",
      "Display orientation: landscape or portrait",
      "landscape",
    )
    .option(
      "--scale-mode <mode>",
      "Scale mode: cover (crop to fill) or fit (letterbox)",
      "cover",
    )
    .option(
      "--background-color <name>",
      "Background palette color for fit mode (black, white, etc.)",
      "white",
    )
    .option(
      "--display-width <width>",
      "Display width in pixels",
      (v) => parseInt(v, 10),
      defaultWidth,
    )
    .option(
      "--display-height <height>",
      "Display height in pixels",
      (v) => parseInt(v, 10),
      defaultHeight,
    )
    .option(
      "-d, --dimension <WxH>",
      "Display dimension (e.g., 1200x1600) - overrides display-width/height",
    )
    .option(
      "--compress-dynamic-range",
      "Compress dynamic range to display range",
    )
    .option("--no-compress-dynamic-range", "Disable dynamic range compression");
}

/** Parse `-d WxH` into displayWidth/displayHeight. No-op if dimension is unset. */
export function applyDimensionOption(options) {
  if (!options.dimension) {
    return;
  }
  const match = String(options.dimension).match(/^(\d+)x(\d+)$/);
  if (!match) {
    throw new Error(
      `Invalid dimension format "${options.dimension}". Use WxH (e.g. 1200x1600)`,
    );
  }
  options.displayWidth = parseInt(match[1], 10);
  options.displayHeight = parseInt(match[2], 10);
}
