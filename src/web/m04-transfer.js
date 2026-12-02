/** Single-variable experiments. Reload or reset always returns to the baseline. */
export const M04_BASELINE = Object.freeze({ chunkSize: 205, burstSize: 3, burstDelayMs: 50 });
export const M04_EXPERIMENTS = Object.freeze({
  baseline: { ...M04_BASELINE },
  'delay-40': { ...M04_BASELINE, burstDelayMs: 40 },
  'delay-25': { ...M04_BASELINE, burstDelayMs: 25 },
  'delay-75': { ...M04_BASELINE, burstDelayMs: 75 },
  'chunk-180': { ...M04_BASELINE, chunkSize: 180 },
  'chunk-128': { ...M04_BASELINE, chunkSize: 128 },
});
let profile = 'baseline';
export function setM04Experiment(value) {
  if (!Object.prototype.hasOwnProperty.call(M04_EXPERIMENTS, value)) throw new Error('Unknown M04 experiment');
  profile = value;
  return getM04Transfer();
}
export function getM04Transfer() { return { profile, ...M04_EXPERIMENTS[profile] }; }
