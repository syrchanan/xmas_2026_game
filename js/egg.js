// For anyone who opens the dev tools.
const ART = [
  '        ,%%%%%%%%%%%%%%%%,',
  '     ,%%%                %%%,',
  '   ,%%      _______         %%,',
  '  %%     __/  |  |_\\___      %%',
  ' %%   ==(o)===(o)=====>>      %%',
  '  %%                         %%',
  '   `%%                     %%`',
  '     `%%%%,    ||    ,%%%%%`',
  '          `%%%%%%%%%%`',
];

export function consoleEgg() {
  console.log(
    `%c${ART.join('\n')}\n%c\n          AVE, FRATER.\n`,
    'color:#3f7a32;font-family:monospace;font-size:12px;line-height:1.2',
    'color:#b5563a;font-family:Cinzel,Georgia,serif;font-size:16px;font-weight:700',
  );
}
