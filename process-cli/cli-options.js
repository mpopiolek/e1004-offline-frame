import { getPreset, getDefaultParams } from "@aitjcize/epaper-image-convert";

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
