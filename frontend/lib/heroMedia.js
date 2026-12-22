// Hero reel clips. Free Mixkit licence (commercial use, no attribution needed): https://mixkit.co/license/#videoFree
// The page plays the local copy in public/videos/ first and falls back to Mixkit's servers.
const clip = (file, id) => [`/videos/${file}`, `https://assets.mixkit.co/videos/${id}/${id}-720.mp4`, `https://assets.mixkit.co/videos/${id}/${id}-360.mp4`];

export const HERO_CLIPS = [
  { id: "bricks", stage: "Foundation & walls", caption: "Strong foundations, laid brick by brick", sources: clip("foundation.mp4", 20874) },
  { id: "site", stage: "Structure", caption: "Built by verified developers and skilled workers", sources: clip("construction.mp4", 1459) },
  { id: "homes", stage: "Finishing", caption: "Finished homes, ready to walk through", sources: clip("homes.mp4", 24945) },
  { id: "aerial", stage: "Handover", caption: "A neighbourhood you'll love coming home to", sources: clip("aerial.mp4", 48394) },
];

export const CLIP_SECONDS = 6.5;
