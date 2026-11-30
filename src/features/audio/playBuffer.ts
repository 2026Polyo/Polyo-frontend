export interface PlayBufferOptions {
  /** Where the sound goes; defaults to the context destination. */
  output?: AudioNode;
  /** Adds a per-sound GainNode when set. Omit to connect straight to `output`. */
  gain?: number;
  rate?: number;
  /** Context time to start at; omit to start now. */
  when?: number;
  onEnded?: () => void;
}

/** One-shot playback shared by every audio path. Nodes disconnect themselves when the sound ends. */
export function playBuffer(
  context: AudioContext,
  buffer: AudioBuffer,
  options: PlayBufferOptions = {},
): AudioBufferSourceNode {
  const output = options.output ?? context.destination;
  const source = context.createBufferSource();
  source.buffer = buffer;
  if (options.rate !== undefined) source.playbackRate.value = options.rate;
  let gain: GainNode | null = null;
  if (options.gain !== undefined) {
    gain = context.createGain();
    gain.gain.value = options.gain;
    source.connect(gain);
    gain.connect(output);
  } else {
    source.connect(output);
  }
  source.onended = () => {
    source.disconnect();
    gain?.disconnect();
    options.onEnded?.();
  };
  if (options.when === undefined) source.start();
  else source.start(options.when);
  return source;
}
