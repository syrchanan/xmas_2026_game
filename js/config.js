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

// Marcus Aurelius in the imperial box during the last race. Quotes are George Long's 1862
// translation (public domain) or new lines in his voice. {colour} is the player's faction.
export const MARCUS = {
  start: "My governor taught me to be neither Green nor Blue.",
  startGreenBlue: "And yet here you are, in {colour}.",
  startOther: "{colour}, he never mentioned.",
  crash: "It is not the crash that disturbs you, but your judgement about it.",
  overtake: ["Adequate.", "Do not be carried away by it.", "Hm.", "The crowd is pleased. The crowd is easily pleased."],
  finalLap: "Near is thy forgetfulness of all things; and near the forgetfulness of thee by all.",
  rivalCrash: "Nothing happens to any man which he is not formed by nature to bear.",
};

export const RACES = [
  { name: "LVGDVNVM", site: "lugdunum", laps: 3, flavor: "Capital of the Gauls. A friendly crowd.", ai: { skill: 0.4, aggression: 0.2, topSpeedMul: 0.88 } },
  { name: "CARTHAGO", site: "carthago", laps: 5, flavor: "Hot sand, and rivals with something to prove.", ai: { skill: 0.6, aggression: 0.4, topSpeedMul: 0.96 } },
  { name: "ROMA",     site: "roma",     laps: 7, flavor: "The Circus Maximus. The Emperor is watching.", ai: { skill: 0.8, aggression: 0.6, topSpeedMul: 0.985 } },
];

export const ENABLE_INTERLUDES = true;
export const DEBUG = false; // shows checkpoints and the racing line; ?debug=1 also enables it
