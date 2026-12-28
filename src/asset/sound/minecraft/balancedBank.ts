// Encoded sample lengths in the same order as MINECRAFT_AUDIO_BANK.files.
const sampleLengths = [
  15615, 15361, 10163, 9985, 22062, 21603, 6897, 6822, 8352, 8509, 8165,
  8881, 9431, 8766, 10487, 11261, 10913, 11947, 9427, 9340, 10599, 9528,
  5922, 6038, 9424, 9894, 8664, 8893, 8271, 8254, 12727, 9771, 7843, 6640,
  10799, 11122, 4725, 5922, 6038, 10432, 8840, 8866, 10194, 9918, 8663,
];

let offset = 12;
export const balancedSampleRanges = sampleLengths.map((bytes) => {
  const range = { offset, bytes };
  offset += bytes;
  return range;
});
