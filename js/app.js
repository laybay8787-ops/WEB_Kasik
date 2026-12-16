(function () {
  window.Kasik = window.Kasik || {};

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  document.addEventListener('DOMContentLoaded', function () {
    var Storage = window.Kasik.Storage;
    var Sound = window.Kasik.Sound;
    var fmt = Storage.formatNC;

    var balanceEl = document.getElementById('balance-value');
    var soundBtn = document.getElementById('sound-toggle-btn');
    var soundOnIcon = document.getElementById('sound-icon-on');
    var soundOffIcon = document.getElementById('sound-icon-off');

    var statBetsEl = document.getElementById('lobby-stat-bets');
    var statWinsEl = document.getElementById('lobby-stat-wins');
    var statMaxWinEl = document.getElementById('lobby-stat-maxwin');
    var statProfitEl = document.getElementById('lobby-stat-profit');
    var historyBodyEl = document.getElementById('lobby-history-body');

    var toastContainer = document.getElementById('toast-container');
    var currentView = 'lobby';

    function toast(message, type) {
      var el = document.createElement('div');
      el.className = 'toast' + (type ? ' ' + type : '');
      el.textContent = message;
      toastContainer.appendChild(el);
      setTimeout(function () {
        el.style.opacity = '0';
        el.style.transition = 'opacity 0.25s ease';
        setTimeout(function () {
          if (el.parentNode) el.parentNode.removeChild(el);
        }, 260);
      }, 2800);
    }

    function openModal(id) {
      var modal = document.getElementById(id);
      if (modal) modal.classList.remove('hidden');
    }

    function closeModal(id) {
      var modal = document.getElementById(id);
      if (modal) modal.classList.add('hidden');
    }

    function navigate(viewId) {
      currentView = viewId;
      document.querySelectorAll('.view').forEach(function (v) {
        v.classList.toggle('active', v.id === 'view-' + viewId);
      });
      document.querySelectorAll('.nav-tab').forEach(function (t) {
        t.classList.toggle('active', t.getAttribute('data-nav') === viewId);
      });
      Sound.click();
    }

    function renderStatsModal(state) {
      var s = state.stats;
      var profit = s.totalReturned - s.totalWagered;
      var winRate = s.totalBets > 0 ? ((s.totalWins / s.totalBets) * 100).toFixed(1) : '0.0';
      var rtp = s.totalWagered > 0 ? ((s.totalReturned / s.totalWagered) * 100).toFixed(1) : '0.0';

      var gamesHtml = Object.keys(s.byGame).map(function (name) {
        var g = s.byGame[name];
        var gp = g.returned - g.wagered;
        return (
          '<tr>' +
            '<td><strong>' + escapeHtml(name) + '</strong></td>' +
            '<td class="mono">' + g.bets + '</td>' +
            '<td class="mono">' + g.wins + '</td>' +
            '<td class="mono">' + fmt(g.wagered) + ' NC</td>' +
            '<td class="mono ' + (gp >= 0 ? 'accent-emerald' : 'accent-crimson') + '">' + (gp >= 0 ? '+' : '') + fmt(gp) + ' NC</td>' +
          '</tr>'
        );
      }).join('');

      if (!gamesHtml) {
        gamesHtml = '<tr><td colspan="5" class="empty-row">Сыграйте хотя бы один раунд для сбора статистики</td></tr>';
      }

      document.getElementById('stats-modal-content').innerHTML =
        '<div class="hero-stats" style="margin-bottom:16px">' +
          '<div class="stat-tile"><span class="stat-label">Всего ставок / Винрейт</span><strong class="mono">' + s.totalBets + ' (' + winRate + '%)</strong></div>' +
          '<div class="stat-tile"><span class="stat-label">Оборот / RTP</span><strong class="mono">' + fmt(s.totalWagered) + ' NC (' + rtp + '%)</strong></div>' +
          '<div class="stat-tile"><span class="stat-label">Макс. выплата</span><strong class="mono accent-cyan">' + fmt(s.maxWin) + ' NC</strong></div>' +
          '<div class="stat-tile"><span class="stat-label">Общий профит</span><strong class="mono ' + (profit >= 0 ? 'accent-emerald' : 'accent-crimson') + '">' + (profit >= 0 ? '+' : '') + fmt(profit) + ' NC</strong></div>' +
        '</div>' +
        '<table class="history-table">' +
          '<thead><tr><th>Игра</th><th>Раунды</th><th>Победы</th><th>Поставлено</th><th>Профит</th></tr></thead>' +
          '<tbody>' + gamesHtml + '</tbody>' +
        '</table>';
    }

    function renderState(state) {
      balanceEl.textContent = fmt(state.balance);

      soundOnIcon.classList.toggle('hidden', !state.soundEnabled);
      soundOffIcon.classList.toggle('hidden', state.soundEnabled);

      var s = state.stats;
      var profit = s.totalReturned - s.totalWagered;
      statBetsEl.textContent = fmt(s.totalBets);
      statWinsEl.textContent = fmt(s.totalWins);
      statMaxWinEl.textContent = fmt(s.maxWin) + ' NC';
      statProfitEl.textContent = (profit >= 0 ? '+' : '') + fmt(profit) + ' NC';
      statProfitEl.className = 'mono ' + (profit >= 0 ? 'accent-emerald' : 'accent-crimson');

      if (!state.history.length) {
        historyBodyEl.innerHTML = '<tr><td colspan="5" class="empty-row">Пока нет сыгранных раундов</td></tr>';
      } else {
        historyBodyEl.innerHTML = state.history.slice(0, 15).map(function (h) {
          var cls = h.payout > h.bet ? 'accent-emerald' : h.payout === h.bet ? 'accent-amber' : 'accent-crimson';
          return (
            '<tr>' +
              '<td><strong>' + escapeHtml(h.game) + '</strong></td>' +
              '<td class="mono">' + fmt(h.bet) + ' NC</td>' +
              '<td>' + escapeHtml(h.resultLabel) + '</td>' +
              '<td class="mono ' + cls + '">' + fmt(h.payout) + ' NC</td>' +
              '<td class="mono muted">' + escapeHtml(h.time) + '</td>' +
            '</tr>'
          );
        }).join('');
      }
    }

    var App = {
      toast: toast,
      openModal: openModal,
      closeModal: closeModal,
      navigate: navigate,
      getCurrentView: function () { return currentView; }
    };
    window.Kasik.App = App;

    // Navigation bindings
    document.querySelectorAll('[data-nav]').forEach(function (el) {
      el.addEventListener('click', function () {
        navigate(el.getAttribute('data-nav'));
      });
    });

    // Modals
    document.getElementById('open-cashier-btn').addEventListener('click', function () {
      openModal('modal-cashier');
      Sound.click();
    });

    document.getElementById('open-stats-btn').addEventListener('click', function () {
      renderStatsModal(Storage.getState());
      openModal('modal-stats');
      Sound.click();
    });

    document.querySelectorAll('[data-close-modal]').forEach(function (el) {
      el.addEventListener('click', function () {
        closeModal(el.getAttribute('data-close-modal'));
      });
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal:not(.hidden)').forEach(function (m) {
          m.classList.add('hidden');
        });
      }
    });

    // Sound toggle
    soundBtn.addEventListener('click', function () {
      var next = !Storage.getState().soundEnabled;
      Storage.setSoundEnabled(next);
      if (next) Sound.click();
    });

    // Cashier refills
    document.querySelectorAll('[data-refill]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var amount = Number(btn.getAttribute('data-refill'));
        Storage.credit(amount);
        Sound.win();
        toast('Баланс пополнен на +' + fmt(amount) + ' NC', 'win');
        closeModal('modal-cashier');
      });
    });

    document.getElementById('reset-progress-btn').addEventListener('click', function () {
      Storage.resetAll();
      Sound.click();
      toast('Аккаунт сброшен: 10 000 NC', '');
      closeModal('modal-cashier');
    });

    // Lobby bonus & clear history
    document.getElementById('lobby-bonus-btn').addEventListener('click', function () {
      var res = Storage.claimLobbyBonus();
      if (res.ok) {
        Sound.win();
        toast('Бонус получен: +' + fmt(res.amount) + ' NC!', 'win');
      } else {
        toast('Следующий бонус через ' + res.waitSec + ' сек.', 'error');
      }
    });

    document.getElementById('lobby-clear-history').addEventListener('click', function () {
      Storage.clearHistory();
      Sound.click();
      toast('История ставок очищена', '');
    });

    // Subscribe to storage updates & init games
    Storage.subscribe(renderState);

    window.Kasik.Games.Slots.init(App);
    window.Kasik.Games.Roulette.init(App);
    window.Kasik.Games.Blackjack.init(App);
    window.Kasik.Games.Crash.init(App);
    window.Kasik.Games.Mines.init(App);
  });
})();
