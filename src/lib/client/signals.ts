"use client";

let audio: AudioContext | undefined;

/** Phones only allow sound after a tap, so call this from the Start scanning button. */
export function unlockSound() {
  try {
    audio ??= new AudioContext();
    void audio.resume();
  } catch {
    // No sound on this device. The screen still says everything.
  }
}

function tone(frequency: number, start: number, length: number, type: OscillatorType) {
  if (!audio || audio.state !== "running") return;
  const at = audio.currentTime + start;
  const oscillator = audio.createOscillator();
  const volume = audio.createGain();
  oscillator.type = type;
  oscillator.frequency.value = frequency;
  volume.gain.setValueAtTime(0.0001, at);
  volume.gain.exponentialRampToValueAtTime(0.4, at + 0.01);
  volume.gain.exponentialRampToValueAtTime(0.0001, at + length);
  oscillator.connect(volume).connect(audio.destination);
  oscillator.start(at);
  oscillator.stop(at + length);
}

/** Two rising notes and one buzz for yes; two low notes and three buzzes for no. */
export function signal(accepted: boolean) {
  if (accepted) {
    tone(784, 0, 0.12, "sine");
    tone(1175, 0.1, 0.25, "sine");
    navigator.vibrate?.(120);
  } else {
    tone(220, 0, 0.18, "square");
    tone(165, 0.2, 0.3, "square");
    navigator.vibrate?.([90, 60, 90, 60, 90]);
  }
}
