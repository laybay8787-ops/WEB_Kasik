(function () {
  window.Kasik = window.Kasik || {};

  var ctx = null;

  function getContext() {
    if (!window.Kasik.Storage.getState().soundEnabled) return null;
    if (!ctx) {
      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(function () {});
    }
    return ctx;
  }

  function tone(freq, duration, type, volume, delay) {
    var audio = getContext();
    if (!audio) return;
    var start = audio.currentTime + (delay || 0);
    var osc = audio.createOscillator();
    var gain = audio.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(volume || 0.08, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  window.Kasik.Sound = {
    click: function () {
      tone(620, 0.05, 'triangle', 0.05, 0);
    },
    chip: function () {
      tone(1180, 0.045, 'sine', 0.06, 0);
      tone(1560, 0.04, 'sine', 0.04, 0.025);
    },
    spinTick: function () {
      tone(340, 0.035, 'square', 0.025, 0);
    },
    card: function () {
      tone(480, 0.06, 'triangle', 0.05, 0);
      tone(720, 0.04, 'sine', 0.03, 0.02);
    },
    gem: function (step) {
      var base = 520 + (step || 0) * 55;
      tone(base, 0.11, 'sine', 0.08, 0);
      tone(base * 1.25, 0.12, 'triangle', 0.06, 0.05);
    },
    win: function () {
      tone(523.25, 0.12, 'triangle', 0.08, 0);
      tone(659.25, 0.12, 'triangle', 0.08, 0.08);
      tone(783.99, 0.16, 'triangle', 0.09, 0.16);
      tone(1046.5, 0.28, 'sine', 0.1, 0.24);
    },
    bigWin: function () {
      var notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
      notes.forEach(function (n, idx) {
        tone(n, 0.22, 'triangle', 0.09, idx * 0.07);
      });
    },
    lose: function () {
      tone(240, 0.16, 'sawtooth', 0.06, 0);
      tone(175, 0.24, 'sawtooth', 0.06, 0.12);
    }
  };
})();
