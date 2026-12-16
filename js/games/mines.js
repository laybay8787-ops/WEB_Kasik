(function () {
  window.Kasik = window.Kasik || {};
  window.Kasik.Games = window.Kasik.Games || {};

  function calcMultiplier(minesCount, openedSafe) {
    if (openedSafe <= 0) return 1.00;
    var mult = 0.97; // 3% house edge
    for (var i = 0; i < openedSafe; i++) {
      mult *= (25 - i) / (25 - minesCount - i);
    }
    return Math.max(1.01, Math.floor(mult * 100) / 100);
  }

  window.Kasik.Games.Mines = {
    init: function (app) {
      var gridEl = document.getElementById('mines-grid');
      var betInput = document.getElementById('mines-bet');
      var minesRange = document.getElementById('mines-count-range');
      var minesLabel = document.getElementById('mines-count-label');
      var currMultEl = document.getElementById('mines-curr-mult');
      var nextMultEl = document.getElementById('mines-next-mult');
      var cashoutValEl = document.getElementById('mines-cashout-val');
      var actionBtn = document.getElementById('mines-action-btn');
      var randomBtn = document.getElementById('mines-random-btn');

      var inGame = false;
      var activeBet = 0;
      var minesCount = 3;
      var board = []; // true = mine, false = gem
      var opened = []; // boolean[25]
      var openedCount = 0;

      function getBet() {
        var val = Math.floor(Number(betInput.value) || 0);
        if (val < 10) val = 10;
        betInput.value = val;
        return val;
      }

      function updateInfo() {
        var curMult = calcMultiplier(minesCount, openedCount);
        var maxSafe = 25 - minesCount;
        var nextMult = openedCount < maxSafe ? calcMultiplier(minesCount, openedCount + 1) : null;

        currMultEl.textContent = curMult.toFixed(2) + '×';
        nextMultEl.textContent = nextMult ? nextMult.toFixed(2) + '×' : 'МАКС';

        var cashoutAmt = inGame && openedCount > 0 ? Math.round(activeBet * curMult) : 0;
        cashoutValEl.textContent = window.Kasik.Storage.formatNC(cashoutAmt) + ' NC';

        if (inGame) {
          if (openedCount > 0) {
            actionBtn.textContent = 'ЗАБРАТЬ ' + window.Kasik.Storage.formatNC(cashoutAmt) + ' NC';
            actionBtn.className = 'btn btn-emerald btn-lg btn-block';
            actionBtn.disabled = false;
          } else {
            actionBtn.textContent = 'ОТКРОЙТЕ КЛЕТКУ';
            actionBtn.className = 'btn btn-secondary btn-lg btn-block';
            actionBtn.disabled = true;
          }
        } else {
          actionBtn.textContent = 'НАЧАТЬ ИГРУ';
          actionBtn.className = 'btn btn-primary btn-lg btn-block';
          actionBtn.disabled = false;
        }
      }

      function buildEmptyGrid() {
        gridEl.innerHTML = '';
        for (var i = 0; i < 25; i++) {
          (function (idx) {
            var tile = document.createElement('button');
            tile.className = 'mine-tile';
            tile.disabled = true;
            tile.addEventListener('click', function () {
              revealTile(idx);
            });
            gridEl.appendChild(tile);
          })(i);
        }
      }

      function revealBoardEnd(hitIdx) {
        var tiles = gridEl.querySelectorAll('.mine-tile');
        for (var i = 0; i < 25; i++) {
          tiles[i].disabled = true;
          if (!opened[i]) {
            tiles[i].classList.add('dim');
            if (board[i]) {
              tiles[i].textContent = '💣';
              tiles[i].classList.add('bomb');
            } else {
              tiles[i].textContent = '💎';
            }
          }
        }
        if (typeof hitIdx === 'number') {
          tiles[hitIdx].classList.remove('dim');
        }
      }

      function cashOut() {
        if (!inGame || openedCount === 0) return;
        var mult = calcMultiplier(minesCount, openedCount);
        var payout = Math.round(activeBet * mult);
        inGame = false;
        betInput.disabled = false;
        minesRange.disabled = false;
        randomBtn.classList.add('hidden');

        window.Kasik.Storage.credit(payout);
        revealBoardEnd(null);
        updateInfo();

        if (mult >= 3) window.Kasik.Sound.bigWin();
        else window.Kasik.Sound.win();

        app.toast('Mines: забрано +' + window.Kasik.Storage.formatNC(payout) + ' NC (' + mult.toFixed(2) + '×)', 'win');
        window.Kasik.Storage.recordRound({
          game: 'Mines',
          bet: activeBet,
          payout: payout,
          isWin: true,
          resultLabel: 'Кристаллы: ' + openedCount + ' (' + mult.toFixed(2) + '×)'
        });
      }

      function revealTile(idx) {
        if (!inGame || opened[idx]) return;
        opened[idx] = true;
        var tiles = gridEl.querySelectorAll('.mine-tile');
        var tile = tiles[idx];
        tile.disabled = true;

        if (board[idx]) {
          // Hit mine
          tile.textContent = '💥';
          tile.classList.add('bomb');
          inGame = false;
          betInput.disabled = false;
          minesRange.disabled = false;
          randomBtn.classList.add('hidden');
          revealBoardEnd(idx);
          updateInfo();
          window.Kasik.Sound.lose();
          app.toast('Бум! Вы попали на мину.', 'error');

          window.Kasik.Storage.recordRound({
            game: 'Mines',
            bet: activeBet,
            payout: 0,
            isWin: false,
            resultLabel: 'Мина (' + minesCount + ' мин)'
          });
        } else {
          // Safe gem
          openedCount += 1;
          tile.textContent = '💎';
          tile.classList.add('gem');
          window.Kasik.Sound.gem(openedCount);
          updateInfo();

          if (openedCount === 25 - minesCount) {
            cashOut();
          }
        }
      }

      function startGame() {
        if (inGame) {
          cashOut();
          return;
        }
        var bet = getBet();
        if (!window.Kasik.Storage.canAfford(bet)) {
          app.toast('Недостаточно NC для ставки!', 'error');
          return;
        }

        window.Kasik.Storage.debit(bet);
        activeBet = bet;
        minesCount = Number(minesRange.value);
        openedCount = 0;
        opened = new Array(25).fill(false);
        board = new Array(25).fill(false);

        // Place mines via Fisher-Yates indices
        var indices = [];
        for (var i = 0; i < 25; i++) indices.push(i);
        for (var k = indices.length - 1; k > 0; k--) {
          var j = Math.floor(Math.random() * (k + 1));
          var tmp = indices[k];
          indices[k] = indices[j];
          indices[j] = tmp;
        }
        for (var m = 0; m < minesCount; m++) {
          board[indices[m]] = true;
        }

        inGame = true;
        betInput.disabled = true;
        minesRange.disabled = true;
        randomBtn.classList.remove('hidden');

        var tiles = gridEl.querySelectorAll('.mine-tile');
        for (var t = 0; t < 25; t++) {
          tiles[t].disabled = false;
          tiles[t].textContent = '';
          tiles[t].className = 'mine-tile';
        }

        window.Kasik.Sound.click();
        updateInfo();
      }

      actionBtn.addEventListener('click', startGame);

      randomBtn.addEventListener('click', function () {
        if (!inGame) return;
        var closed = [];
        for (var i = 0; i < 25; i++) {
          if (!opened[i]) closed.push(i);
        }
        if (closed.length > 0) {
          var pick = closed[Math.floor(Math.random() * closed.length)];
          revealTile(pick);
        }
      });

      minesRange.addEventListener('input', function () {
        if (inGame) return;
        minesCount = Number(minesRange.value);
        minesLabel.textContent = String(minesCount);
        updateInfo();
      });

      document.querySelectorAll('[data-mines-count]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          if (inGame) return;
          minesCount = Number(btn.getAttribute('data-mines-count'));
          minesRange.value = String(minesCount);
          minesLabel.textContent = String(minesCount);
          updateInfo();
        });
      });

      document.querySelectorAll('[data-mines-mod]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          if (inGame) return;
          var b = getBet();
          betInput.value = btn.getAttribute('data-mines-mod') === 'half' ? Math.max(10, Math.floor(b / 2)) : b * 2;
        });
      });

      document.querySelectorAll('[data-mines-preset]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          if (inGame) return;
          betInput.value = btn.getAttribute('data-mines-preset');
        });
      });

      buildEmptyGrid();
      updateInfo();
    }
  };
})();
