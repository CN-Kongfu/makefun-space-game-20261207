'use strict';
(() => {
  const T = window.Tideglass;
  let context, master, drone, lastMusic = -1;
  const music = [174.61, 220, 261.63, 329.63, 293.66, 220, 196, 261.63];
  T.audio = {
    muted: false,
    start() {
      if (!context) {
        context = new (window.AudioContext || window.webkitAudioContext)();
        master = context.createGain();
        master.gain.value = .2;
        master.connect(context.destination);
        drone = context.createOscillator();
        drone.type = 'sine';
        drone.frequency.value = 55;
        const gain = context.createGain();
        gain.gain.value = .065;
        drone.connect(gain).connect(master);
        drone.start();
      }
      context.resume().catch(() => {});
    },
    setMute(value) {
      this.muted = value;
      if (master) master.gain.setTargetAtTime(value ? 0 : .2, context.currentTime, .08);
    },
    note(frequency, duration = .5, type = 'sine', volume = .15, delay = 0) {
      if (!context || this.muted) return;
      const at = context.currentTime + delay;
      const oscillator = context.createOscillator(), envelope = context.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, at);
      envelope.gain.setValueAtTime(0, at);
      envelope.gain.linearRampToValueAtTime(volume, at + .025);
      envelope.gain.exponentialRampToValueAtTime(.0001, at + duration);
      oscillator.connect(envelope).connect(master);
      oscillator.start(at);
      oscillator.stop(at + duration + .1);
    },
    play(event) {
      if (event === 'scan') {
        this.note(110, .65, 'sine', .3);
        [330, 440, 660].forEach((f, i) => this.note(f, .55, 'triangle', .08, i * .12));
      } else if (event === 'discovery') {
        [261.63, 329.63, 392, 523.25, 659.25].forEach((f, i) => this.note(f, 1.5, 'sine', .17, i * .16));
      } else if (event === 'land') {
        [196, 146.83, 98].forEach((f, i) => this.note(f, 1, 'triangle', .14, i * .16));
      } else if (event === 'warning') {
        this.note(155, .25, 'triangle', .2);
        this.note(155, .25, 'triangle', .15, .35);
      } else if (event === 'beacon') {
        [130.81, 196, 261.63, 329.63, 392, 523.25].forEach((f, i) => this.note(f, 3.5, 'sine', .19, i * .24));
      } else {
        this.note(330, .3, 'sine', .08);
      }
    },
    tick(elapsed, thrusting) {
      if (!context || this.muted) return;
      drone.frequency.setTargetAtTime(thrusting ? 66 : T.state.mode === 'surface' ? 49 : 55, context.currentTime, .5);
      const beat = Math.floor(elapsed / 4.5);
      if (beat !== lastMusic) {
        lastMusic = beat;
        this.note(music[beat % music.length], 3.8, 'sine', .065);
        this.note(music[beat % music.length] * 1.5, 3, 'sine', .025, .8);
      }
    },
  };
})();
