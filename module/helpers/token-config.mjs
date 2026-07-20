export function applyDefaultTokenVision(tokenData = {}) {
  return {
    ...tokenData,
    vision: true,
    sight: {
      enabled: true,
      ...(tokenData.sight || {}),
    },
  };
}
