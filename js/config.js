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
// translation (public domain) or new lines in his voice. {colour} is the player's faction; {horse}
// (here and in BOX) is one of the player's horses.
export const MARCUS = {
  start: "My governor taught me to be neither Green nor Blue.",
  startGreenBlue: "And yet here you are, in {colour}.",
  startOther: "{colour}, he never mentioned.",
  crash: "It is not the crash that disturbs you, but your judgement about it.",
  overtake: ["Adequate.", "Do not be carried away by it.", "Hm.", "The crowd is pleased. The crowd is easily pleased.", "Credit {horse}. The horse does not ask for it."],
  finalLap: "Near is thy forgetfulness of all things; and near the forgetfulness of thee by all.",
  rivalCrash: "Nothing happens to any man which he is not formed by nature to bear.",
};

// Whoever sits in the box of honour at each venue: their in-race lines and their verdict on
// your race (shown on the results screen). Each verdict has several lines, picked at random;
// {n} is a number in Roman numerals.
export const BOX = {
  lugdunum: {
    title: "LEGATVS", // the provincial governor: eager, and very keen that Rome hears good things
    start: "Welcome to Lugdunum! Do try to make it look easy.",
    crash: "Oh dear. Someone sweep that up before anyone important notices.",
    overtake: ["Splendid!", "Bravo! I shall mention it in my letter to Rome.", "Yes! Yes! Well, quite.", "Go on, {horse}! I know that horse. Well, I know its name."],
    finalLap: "Last lap! Do mention Lugdunum in Rome.",
    rivalCrash: "Is that bad? It looks bad.",
    verdict: {
      photo: [
        "By a nose! I shall describe it as 'commanding' in my report.",
        "That close? My heart. My poor heart.",
        "A whisker! Somebody write down exactly how far. Generously.",
      ],
      comeback: [
        "Last to first! I had money on... never mind.",
        "From the back of the field! I knew it all along. Mostly.",
        "Last, then first! I must tell Rome. Rome loves a comeback.",
      ],
      crashWin: [
        "You crashed, and still won! Lugdunum admires persistence.",
        "A crash, and then a victory! The best stories have a crash in the middle.",
        "Dented, dusty, and first. I'll leave out the dented part.",
      ],
      wire: [
        "In front from the gates to the line. Rome will hear of this.",
        "Nobody passed you all day! Is that allowed? It must be allowed.",
        "First the whole way. I barely had to watch. I watched anyway!",
      ],
      whipHappy: [
        "{n} cracks of the whip. Your horses will be writing to the Senate.",
        "{n} cracks! I counted. Well, my secretary counted.",
        "{n} cracks of the whip. The horses look tired. I look tired.",
      ],
      noWhip: [
        "Not one crack of the whip, and you won anyway. Show-off.",
        "You never touched the whip! The horses adore you. So do I.",
        "No whip at all. Is that a new method? Can I write it down?",
      ],
      mile: [
        "Won by {n} seconds. Was anyone else in the race?",
        "{n} seconds clear! The others are still arriving, I think.",
        "{n} seconds! I'll round it up in my letter. To a day.",
      ],
      passes: [
        "{n} overtakes! I lost count. I didn't, it was {n}.",
        "You passed {n} chariots. Lugdunum likes a busy race.",
      ],
      win: [
        "Splendid! Lugdunum salutes you.",
        "Bravo! Bravo! Someone fetch the victor a cushion.",
        "A win for Lugdunum! Well, for you. But in Lugdunum!",
      ],
      crashed: [
        "{n} crashes. The groundsmen will be up all night.",
        "{n} crashes. We'll need more sand. And more groundsmen.",
        "{n} crashes. Perhaps fewer next time? Just a thought.",
      ],
      crashedOnce: [
        "Oh, that crash. We shan't mention it. To anyone. Ever.",
        "One little crash. Could happen to anyone. Did happen to you.",
        "The crash was very dramatic. I'll call it 'dramatic'.",
      ],
      close: [
        "Beaten by {n} tenths of a second. So close I nearly stood up.",
        "{n} tenths of a second! I did stand up. Then I sat down again.",
        "{n} tenths. Next time, simply be {n} tenths faster!",
      ],
      last: [
        "Fourth. Well, someone has to be.",
        "Last, but with spirit! I saw spirit. I'm almost sure.",
        "Last place. Never mind. Lugdunum is famously forgiving.",
      ],
      lose: [
        "Not today. Lugdunum believes in second chances.",
        "Ah. Well. The horses looked lovely, at least.",
        "Next time! There is always a next time in Lugdunum.",
      ],
    },
  },
  carthago: {
    title: "PROCONSVL", // the proconsul of Africa: dry, and very hot
    start: "Africa welcomes you. Africa is also very hot.",
    crash: "In this heat? Bold.",
    overtake: ["Hm. Not bad.", "Someone fetch me a fan.", "I may have to stay awake for this.", "{horse} looks thirsty. A good sign, in Africa."],
    finalLap: "Final lap. Then shade, I hope.",
    rivalCrash: "The sand claims another.",
    verdict: {
      photo: [
        "A nose in it. I almost woke up.",
        "That close, in this heat? Exhausting to watch.",
        "By a nose. The heat makes everyone's nose longer.",
      ],
      comeback: [
        "Last to first. The heat must have got to the others.",
        "From the back? Patient. Or sun-struck. Either way.",
        "Last, then first. I would applaud, but it's very hot.",
      ],
      crashWin: [
        "You crashed and still won. Africa is impressed, and dusty.",
        "A crash and a win. You've had a fuller afternoon than me.",
        "You won, despite the crash. Or because of it. Who knows.",
      ],
      wire: [
        "In front the whole way. Efficient. I approve of efficient.",
        "Led every lap. No suspense at all. Lovely. I dozed.",
        "First from start to finish. Like a tax collector.",
      ],
      whipHappy: [
        "{n} cracks of the whip. In this heat? The horses will want words.",
        "{n} cracks. The horses are filing a complaint with my office.",
        "{n} cracks of the whip. I could hear them over my fan.",
      ],
      noWhip: [
        "Never touched the whip. Conserving energy. Wise, in Africa.",
        "No whip at all. You understand this climate.",
        "Not one crack. I respect anyone who does less in the heat.",
      ],
      mile: [
        "{n} seconds clear. I could have napped at the finish.",
        "{n} seconds ahead. I did nap, briefly.",
        "Won by {n} seconds. The others are still out there. In the sun.",
      ],
      passes: [
        "{n} overtakes. So much effort. In this heat.",
        "You passed {n} chariots. My fan-bearer passed out once.",
      ],
      win: [
        "Well driven. Now, where is my shade?",
        "A win. Good. Can we all go inside now?",
        "Africa salutes you. Slowly. It's hot.",
      ],
      crashed: [
        "{n} crashes. The sand is having a good day.",
        "{n} crashes. The sand will keep the pieces. It keeps everything.",
        "{n} crashes. Ambitious. Ill-advised. But ambitious.",
      ],
      crashedOnce: [
        "A crash. The sand gets everyone eventually.",
        "You crashed. It happens. Usually to other people.",
        "One crash. Mind the drifts. Everyone forgets the drifts.",
      ],
      close: [
        "{n} tenths of a second. Carthage remembers close calls.",
        "Missed by {n} tenths. Painful. Like this heat.",
        "{n} tenths of a second. A cooler day, and you'd have had it.",
      ],
      last: [
        "Last. The heat, I expect. It is always the heat.",
        "Last place. At least you were in the race the longest.",
        "Last. Africa has seen worse. Not recently.",
      ],
      lose: [
        "Not your day. It is too hot for anyone's day.",
        "Beaten. Rest, drink water, try again.",
        "Not this time. The sand is fickle.",
      ],
    },
  },
  roma: {
    title: "IMPERATOR", // Marcus: his in-race lines are MARCUS above
    verdict: {
      photo: [
        "By a nose. Remember how small the margin is in all things.",
        "So narrow. Victory and defeat are nearer than they look.",
        "A hair's breadth. Hold it lightly; it was nearly not yours.",
      ],
      comeback: [
        "Last, then first. Fortune turns; so does the track.",
        "From the back to the front. Things change. Remember that tomorrow.",
        "You began behind. Where you begin is not where you end.",
      ],
      crashWin: [
        "You fell, and rose again, and won. That is the whole of it.",
        "You fell. You went on. The going on is what counts.",
        "A crash, and still the laurel. What stopped you only slowed you.",
      ],
      wire: [
        "First from the gates to the line. Do not let it make you proud.",
        "You led throughout. Easy days teach least; be wary of them.",
        "Never headed. Well done. Now forget it, as the crowd will.",
      ],
      whipHappy: [
        "{n} cracks of the whip. The horses bore it. Will you?",
        "{n} cracks. Ask whether each one was needed.",
        "{n} times the whip. Haste is not the same as speed.",
      ],
      noWhip: [
        "Not once did you use the whip. Admirable restraint.",
        "No whip. You let the horses do what horses do. Good.",
        "You won without the whip. Gentleness is also strength.",
      ],
      mile: [
        "{n} seconds clear. Even so, the crowd will forget by supper.",
        "{n} seconds ahead. Do not mistake a large margin for a large soul.",
        "By {n} seconds. A fine day. Days end.",
      ],
      passes: [
        "{n} times you passed a rival. Each was a choice, well made.",
        "{n} overtakes. You went where the race let you go.",
      ],
      win: [
        "Well raced. Come, the laurel is waiting.",
        "You did your work well. That is enough.",
        "Victory. Accept it without arrogance.",
      ],
      crashed: [
        "{n} crashes. Begin again; that is always permitted.",
        "{n} crashes. Each time you stood up. Keep doing that.",
        "{n} crashes. The track is indifferent. Be indifferent back.",
      ],
      crashedOnce: [
        "You crashed. It is not the fall but the judgement of it.",
        "One crash. It has passed. Let it stay passed.",
        "A crash. You are hurt only if you say you are.",
      ],
      close: [
        "{n} tenths of a second. Near is not the same as there.",
        "{n} tenths. So little. Let it go; it weighs nothing.",
        "Beaten by {n} tenths. Tomorrow will not ask about today.",
      ],
      last: [
        "Last. Someone must be; today it was you.",
        "Last. The order of the finish is not the order of worth.",
        "Last place. Nothing is lost that cannot be raced again.",
      ],
      lose: [
        "You lost. It harms you only if you judge it so.",
        "Not today. Do what is before you; the next race is before you.",
        "Defeat is a thing that happens. It is not a thing that you are.",
      ],
    },
  },
};

export const RACES = [
  { name: "LVGDVNVM", site: "lugdunum", laps: 3, flavor: "Capital of the Gauls. A friendly crowd.", ai: { skill: 0.4, aggression: 0.2, topSpeedMul: 0.88 } },
  { name: "CARTHAGO", site: "carthago", laps: 5, flavor: "Hot sand, and rivals with something to prove.", ai: { skill: 0.6, aggression: 0.4, topSpeedMul: 0.96 } },
  { name: "ROMA",     site: "roma",     laps: 7, flavor: "The Circus Maximus. The Emperor is watching.", ai: { skill: 0.8, aggression: 0.6, topSpeedMul: 0.995 } },
];

export const ENABLE_INTERLUDES = true;
export const DEBUG = false; // shows checkpoints and the racing line; ?debug=1 also enables it
