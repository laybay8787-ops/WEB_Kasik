(function () {
  window.Kasik = window.Kasik || {};

  var STORAGE_KEY = 'neon_kasik_state_v1';
  var DEFAULT_BALANCE = 10000;

  function createDefaultState() {
    return {
      balance: DEFAULT_BALANCE,
      soundEnabled: true,
      lastBonusAt: 0,
      stats: {
        totalBets: 0,
        totalWins: 0,
        totalWagered: 0,
        totalReturned: 0,
        maxWin: 0,
        byGame: {}
      },
      history: [],
      rouletteRecent: [],
      crashRecent: [2.14, 1.38, 5.42, 1.09, 3.25, 1.84]
    };
  }

  function loadState() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultState();
      var parsed = JSON.parse(raw);
      var def = createDefaultState();
      return {
        balance: typeof parsed.balance === 'number' && parsed.balance >= 0 ? Math.floor(parsed.balance) : def.balance,
        soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : def.soundEnabled,
        lastBonusAt: typeof parsed.lastBonusAt === 'number' ? parsed.lastBonusAt : 0,
        stats: Object.assign({}, def.stats, parsed.stats || {}, {
          byGame: (parsed.stats && parsed.stats.byGame) || {}
        }),
        history: Array.isArray(parsed.history) ? parsed.history.slice(0, 50) : [],
        rouletteRecent: Array.isArray(parsed.rouletteRecent) ? parsed.rouletteRecent.slice(0, 18) : [],
        crashRecent: Array.isArray(parsed.crashRecent) && parsed.crashRecent.length ? parsed.crashRecent.slice(0, 16) : def.crashRecent
      };
    } catch (e) {
      return createDefaultState();
    }
  }

  var state = loadState();
  var listeners = [];

  function saveState() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      // Fallback gracefully when localStorage is unavailable
    }
  }

  function notify() {
    saveState();
    listeners.forEach(function (fn) {
      try { fn(state); } catch (e) {}
    });
  }

  function formatNC(num) {
    var n = Math.round(Number(num) || 0);
    return n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  }

  window.Kasik.Storage = {
    getState: function () {
      return state;
    },
    getBalance: function () {
      return state.balance;
    },
    canAfford: function (amount) {
      return Number.isFinite(amount) && amount > 0 && state.balance >= amount;
    },
    debit: function (amount) {
      var val = Math.floor(Number(amount));
      if (!Number.isFinite(val) || val <= 0 || state.balance < val) return false;
      state.balance -= val;
      notify();
      return true;
    },
    credit: function (amount) {
      var val = Math.floor(Number(amount));
      if (!Number.isFinite(val) || val <= 0) return false;
      state.balance += val;
      notify();
      return true;
    },
    recordRound: function (entry) {
      // entry: { game, bet, payout, resultLabel }
      var bet = Math.floor(Number(entry.bet) || 0);
      var payout = Math.floor(Number(entry.payout) || 0);
      var isWin = payout > bet || (payout > 0 && entry.isWin === true);
      var profit = payout - bet;

      state.stats.totalBets += 1;
      state.stats.totalWagered += bet;
      state.stats.totalReturned += payout;
      if (isWin) state.stats.totalWins += 1;
      if (payout > state.stats.maxWin) state.stats.maxWin = payout;

      if (!state.stats.byGame[entry.game]) {
        state.stats.byGame[entry.game] = { bets: 0, wins: 0, wagered: 0, returned: 0 };
      }
      var gs = state.stats.byGame[entry.game];
      gs.bets += 1;
      gs.wagered += bet;
      gs.returned += payout;
      if (isWin) gs.wins += 1;

      var now = new Date();
      var hh = String(now.getHours()).padStart(2, '0');
      var mm = String(now.getMinutes()).padStart(2, '0');
      var ss = String(now.getSeconds()).padStart(2, '0');

      state.history.unshift({
        game: entry.game,
        bet: bet,
        payout: payout,
        profit: profit,
        resultLabel: entry.resultLabel || (payout > 0 ? 'Выигрыш' : 'Проигрыш'),
        time: hh + ':' + mm + ':' + ss
      });
      if (state.history.length > 50) state.history.length = 50;

      notify();
    },
    pushRouletteRecent: function (num) {
      state.rouletteRecent.unshift(num);
      if (state.rouletteRecent.length > 18) state.rouletteRecent.length = 18;
      notify();
    },
    pushCrashRecent: function (mult) {
      state.crashRecent.unshift(Number(mult.toFixed(2)));
      if (state.crashRecent.length > 16) state.crashRecent.length = 16;
      notify();
    },
    clearHistory: function () {
      state.history = [];
      notify();
    },
    setSoundEnabled: function (enabled) {
      state.soundEnabled = Boolean(enabled);
      notify();
    },
    claimLobbyBonus: function () {
      var now = Date.now();
      var cooldown = 60 * 1000; // 1 minute cooldown for fun offline play
      var left = state.lastBonusAt + cooldown - now;
      if (left > 0) {
        return { ok: false, waitSec: Math.ceil(left / 1000) };
      }
      state.lastBonusAt = now;
      state.balance += 2500;
      notify();
      return { ok: true, amount: 2500 };
    },
    resetAll: function () {
      var keepSound = state.soundEnabled;
      state = createDefaultState();
      state.soundEnabled = keepSound;
      notify();
    },
    subscribe: function (fn) {
      listeners.push(fn);
      fn(state);
    },
    formatNC: formatNC
  };
})();
