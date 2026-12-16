(function () {
  window.Kasik = window.Kasik || {};
  window.Kasik.Games = window.Kasik.Games || {};

  var SYMBOLS = [
    { id: '7', icon: '7️⃣', label: 'SEVEN', weight: 4, pays: { 3: 4, 4: 15, 5: 60 } },
    { id: 'D', icon: '💎', label: 'DIAMOND', weight: 6, pays: { 3: 2.5, 4: 8, 5: 30 } },
    { id: 'Z', icon: '⚡', label: 'VOLT', weight: 9, pays: { 3: 1.5, 4: 5, 5: 16 } },
    { id: 'G', icon: '🍇', label: 'GRAPE', weight: 13, pays: { 3: 1, 4: 3, 5: 10 } },
    { id: 'L', icon: '🍋', label: 'LEMON', weight: 15, pays: { 3: 0.8, 4: 2.2, 5: 7 } },
    { id: 'C', icon: '🍒', label: 'CHERRY', weight: 16, pays: { 3: 0.6, 4: 1.8, 5: 5 } },
    { id: 'W', icon: '🃏', label: 'WILD', weight: 4, isWild: true, pays: { 3: 5, 4: 20, 5: 80 } },
    { id: 'S', icon: '🌟', label: 'SCATTER', weight: 4, isScatter: true, pays: { 3: 3, 4: 12, 5: 40 } }
  ];

  var PAYLINES = [
    [1, 1, 1, 1, 1],
    [0, 0, 0, 0, 0],
    [2, 2, 2, 2, 2],
    [0, 1, 2, 1, 0],
    [2, 1, 0, 1, 2],
    [0, 0, 1, 2, 2],
    [2, 2, 1, 0, 0],
    [1, 0, 1, 2, 1],
    [1, 2, 1, 0, 1],
    [0, 1, 1, 1, 0]
  ];

  var totalWeight = SYMBOLS.reduce(function (acc, s) { return acc + s.weight; }, 0);

  function pickSymbol() {
    var r = Math.random() * totalWeight;
    for (var i = 0; i < SYMBOLS.length; i++) {
      r -= SYMBOLS[i].weight;
      if (r <= 0) return SYMBOLS[i];
    }
    return SYMBOLS[0];
  }

  function evaluateGrid(grid, bet) {
    var totalWin = 0;
    var winningCells = {};
    var winningLines = [];

    // Check 10 paylines left-to-right
    PAYLINES.forEach(function (line, lineIdx) {
      var lineSyms = [];
      for (var c = 0; c < 5; c++) {
        lineSyms.push(grid[c][line[c]]);
      }

      // Determine base symbol (first non-wild)
      var target = null;
      for (var i = 0; i < 5; i++) {
        if (lineSyms[i].isScatter) break;
        if (!lineSyms[i].isWild) {
          target = lineSyms[i];
          break;
        }
      }
      if (!target) {
        // Check if starts with wilds all the way or interrupted by scatter
        if (lineSyms[0].isWild) {
          target = SYMBOLS.find(function (s) { return s.isWild; });
        }
      }
      if (!target || target.isScatter) return;

      var count = 0;
      for (var j = 0; j < 5; j++) {
        var cur = lineSyms[j];
        if (cur.id === target.id || (cur.isWild && !target.isScatter)) {
          count++;
        } else {
          break;
        }
      }

      if (count >= 3 && target.pays[count]) {
        var lineWin = Math.round(bet * target.pays[count]);
        totalWin += lineWin;
        winningLines.push(lineIdx + 1);
        for (var k = 0; k < count; k++) {
          winningCells[k + '-' + line[k]] = true;
        }
      }
    });

    // Check scatters anywhere
    var scatterCoords = [];
    for (var col = 0; col < 5; col++) {
      for (var row = 0; row < 3; row++) {
        if (grid[col][row].isScatter) {
          scatterCoords.push(col + '-' + row);
        }
      }
    }
    if (scatterCoords.length >= 3) {
      var scatterSym = SYMBOLS.find(function (s) { return s.isScatter; });
      var scCount = Math.min(scatterCoords.length, 5);
      var scWin = Math.round(bet * scatterSym.pays[scCount]);
      totalWin += scWin;
      scatterCoords.forEach(function (coord) {
        winningCells[coord] = true;
      });
      winningLines.push('SCATTER×' + scatterCoords.length);
    }

    return {
      totalWin: totalWin,
      winningCells: winningCells,
      winningLines: winningLines
    };
  }

  window.Kasik.Games.Slots = {
    init: function (app) {
      var reelsEl = document.getElementById('slots-reels');
      var bannerEl = document.getElementById('slots-banner');
      var betInput = document.getElementById('slots-bet');
      var spinBtn = document.getElementById('slots-spin-btn');
      var autoBtn = document.getElementById('slots-auto-btn');
      var lastWinEl = document.getElementById('slots-last-win');
      var winLinesEl = document.getElementById('slots-win-lines');
      var paytableInlineEl = document.getElementById('slots-paytable-inline');
      var paytableBtn = document.getElementById('slots-paytable-btn');
      var paytableModalBody = document.getElementById('paytable-modal-body');

      var spinning = false;
      var autoSpin = false;
      var autoTimer = null;
      var grid = [];

      // Render paytables
      var payHtml = SYMBOLS.map(function (s) {
        return (
          '<div class="paytable-row">' +
            '<span>' + s.icon + ' <strong>' + s.label + '</strong></span>' +
            '<span class="mono muted">3: ' + s.pays[3] + '× • 4: ' + s.pays[4] + '× • 5: <strong class="accent-cyan">' + s.pays[5] + '×</strong></span>' +
          '</div>'
        );
      }).join('');
      paytableInlineEl.innerHTML = payHtml;
      paytableModalBody.innerHTML =
        '<p class="muted" style="margin-top:0">Множители указаны от общей ставки на спин (10 линий слева направо). 🃏 WILD заменяет любые символы кроме 🌟 SCATTER.</p>' +
        '<div class="paytable-mini">' + payHtml + '</div>';

      paytableBtn.addEventListener('click', function () {
        app.openModal('modal-paytable');
      });

      function buildInitialGrid() {
        grid = [];
        for (var c = 0; c < 5; c++) {
          var colArr = [];
          for (var r = 0; r < 3; r++) {
            colArr.push(pickSymbol());
          }
          grid.push(colArr);
        }
        renderGrid({}, []);
      }

      function renderGrid(winCells, spinningCols) {
        var html = '';
        for (var c = 0; c < 5; c++) {
          html += '<div class="slot-col">';
          for (var r = 0; r < 3; r++) {
            var sym = grid[c][r];
            var cls = 'slot-cell';
            if (spinningCols && spinningCols[c]) cls += ' spinning';
            if (winCells && winCells[c + '-' + r]) cls += ' win-cell';
            var sub = sym.isWild ? '<small>WILD</small>' : sym.isScatter ? '<small>SCATTER</small>' : '';
            html += '<div class="' + cls + '">' + sym.icon + sub + '</div>';
          }
          html += '</div>';
        }
        reelsEl.innerHTML = html;
      }

      function stopAuto() {
        autoSpin = false;
        if (autoTimer) {
          clearTimeout(autoTimer);
          autoTimer = null;
        }
        autoBtn.textContent = 'Автоспин: Выкл';
        autoBtn.classList.remove('btn-violet');
      }

      function getBet() {
        var val = Math.floor(Number(betInput.value) || 0);
        if (val < 10) val = 10;
        betInput.value = val;
        return val;
      }

      function spin() {
        if (spinning) return;
        var bet = getBet();
        if (!window.Kasik.Storage.canAfford(bet)) {
          stopAuto();
          app.toast('Недостаточно NC для ставки!', 'error');
          window.Kasik.Sound.lose();
          return;
        }

        window.Kasik.Storage.debit(bet);
        window.Kasik.Sound.click();
        spinning = true;
        spinBtn.disabled = true;
        bannerEl.classList.add('hidden');
        winLinesEl.textContent = '—';

        var targetGrid = [];
        for (var c = 0; c < 5; c++) {
          var colArr = [];
          for (var r = 0; r < 3; r++) {
            colArr.push(pickSymbol());
          }
          targetGrid.push(colArr);
        }

        var spinningCols = { 0: true, 1: true, 2: true, 3: true, 4: true };

        var tickInterval = setInterval(function () {
          for (var c = 0; c < 5; c++) {
            if (spinningCols[c]) {
              for (var r = 0; r < 3; r++) {
                grid[c][r] = pickSymbol();
              }
            }
          }
          renderGrid({}, spinningCols);
          window.Kasik.Sound.spinTick();
        }, 85);

        [0, 1, 2, 3, 4].forEach(function (colIdx) {
          setTimeout(function () {
            spinningCols[colIdx] = false;
            grid[colIdx] = targetGrid[colIdx];
            window.Kasik.Sound.chip();
            renderGrid({}, spinningCols);

            if (colIdx === 4) {
              clearInterval(tickInterval);
              spinning = false;
              spinBtn.disabled = false;

              var res = evaluateGrid(grid, bet);
              renderGrid(res.winningCells, {});

              if (res.totalWin > 0) {
                window.Kasik.Storage.credit(res.totalWin);
                lastWinEl.textContent = '+' + window.Kasik.Storage.formatNC(res.totalWin) + ' NC';
                winLinesEl.textContent = res.winningLines.join(', ');
                bannerEl.textContent = (res.totalWin >= bet * 10 ? 'МЕГА ВЫИГРЫШ! ' : 'ВЫИГРЫШ: ') + '+' + window.Kasik.Storage.formatNC(res.totalWin) + ' NC';
                bannerEl.classList.remove('hidden');
                if (res.totalWin >= bet * 8) {
                  window.Kasik.Sound.bigWin();
                } else {
                  window.Kasik.Sound.win();
                }
              } else {
                lastWinEl.textContent = '0 NC';
                winLinesEl.textContent = 'Нет';
              }

              window.Kasik.Storage.recordRound({
                game: 'Слоты 5×3',
                bet: bet,
                payout: res.totalWin,
                resultLabel: res.totalWin > 0 ? ('Линии: ' + res.winningLines.join(', ')) : 'Пустой спин',
                isWin: res.totalWin > 0
              });

              if (autoSpin) {
                autoTimer = setTimeout(spin, 650);
              }
            }
          }, 420 + colIdx * 200);
        });
      }

      spinBtn.addEventListener('click', spin);

      autoBtn.addEventListener('click', function () {
        if (autoSpin) {
          stopAuto();
        } else {
          autoSpin = true;
          autoBtn.textContent = 'Автоспин: Вкл';
          autoBtn.classList.add('btn-violet');
          if (!spinning) spin();
        }
      });

      document.querySelectorAll('[data-slots-mod]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          if (spinning) return;
          var cur = getBet();
          betInput.value = btn.dataset.slotsMod === 'half' ? Math.max(10, Math.floor(cur / 2)) : cur * 2;
        });
      });

      document.querySelectorAll('[data-slots-preset]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          if (spinning) return;
          betInput.value = Number(btn.dataset.slotsPreset);
        });
      });

      document.addEventListener('keydown', function (e) {
        if (e.code === 'Space' && app.getCurrentView() === 'slots' && !document.querySelector('.modal:not(.hidden)')) {
          if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
          e.preventDefault();
          spin();
        }
      });

      buildInitialGrid();
    }
  };
})();
