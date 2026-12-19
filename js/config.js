// Personal content and race tuning.

export const GIFT = {
  // Base64 (UTF-8) so the reveal isn't readable by casually viewing source.
  // Encode new strings with tools/encode.html.
  title: "TUVESVRBVElPTlM=",
  subtitle: "TWFyY3VzIEF1cmVsaXVz",
  edition: "SGF5cyBUcmFuc2xhdGlvbgpMZWF0aGVyYm91bmQgRWRpdGlvbg==", 
  arrival: "QXJyaXZpbmcgc29vbg==",
  coverImage: "YXNzZXRzL2NvdmVyLndlYnA=", // a generated placeholder is used if the file is missing
};

// Lines for the prize ceremony (not spoilers, so plain text).
export const CEREMONY = {
  summons: "The Emperor summons the victor.",
  prizes: "The palm and the laurel are yours.",
  emperor: "You have won. But the true prize is still on the road from the provinces, and will be sent directly to your estate…",
};

export const RACES = [
  { name: "LVGDVNVM", laps: 3, flavor: "Capital of the Gauls. A friendly crowd.", ai: { skill: 0.4, aggression: 0.2, topSpeedMul: 0.88 } },
  { name: "CARTHAGO", laps: 5, flavor: "Hot sand, and rivals with something to prove.", ai: { skill: 0.6, aggression: 0.4, topSpeedMul: 0.97 } },
  { name: "ROMA",     laps: 7, flavor: "The Circus Maximus. The Emperor is watching.", ai: { skill: 0.8, aggression: 0.6, topSpeedMul: 1.00 } },
];

export const ENABLE_INTERLUDES = true;
export const DEBUG = false; // shows checkpoints and the racing line; ?debug=1 also enables it
