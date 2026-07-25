export const QUALITY = Object.freeze({
  LOW: Object.freeze({
    name: "low",
    pixelRatio: 1,
    shadows: false,
    antialias: false,
    roomDetail: 0,
  }),
  MEDIUM: Object.freeze({
    name: "medium",
    pixelRatio: 1.25,
    shadows: false,
    antialias: true,
    roomDetail: 1,
  }),
  HIGH: Object.freeze({
    name: "high",
    pixelRatio: 1.75,
    shadows: true,
    antialias: true,
    roomDetail: 2,
  }),
});

export function selectInitialQuality({ mobile, devicePixelRatio }) {
  if (mobile) return QUALITY.MEDIUM;
  return devicePixelRatio > 1 ? QUALITY.HIGH : QUALITY.MEDIUM;
}

export function nextQuality(profile, sustainedFrameMs) {
  if (sustainedFrameMs <= 20) return profile;
  if (profile.name === QUALITY.HIGH.name) return QUALITY.MEDIUM;
  return QUALITY.LOW;
}
