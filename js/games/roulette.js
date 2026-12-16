(function () {
  window.Kasik = window.Kasik || {};
  window.Kasik.Games = window.Kasik.Games || {};

  var WHEEL_ORDER = [
    0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10,
    5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26
  ];

  var RED_SET = {
    1: 1, 3: 1, 5: 1, 7: 1, 9: 1, 12: 1, 14: 1, 16: 1, 18: 1,
    19: 1, 21: 1, 23: 1, 25: 1, 27: 1, 30: 1, 32: 1, 34: 1, 36: 1
  };

  function getColor(n) {
    if (n === 0) return 'green';
    return RED_SET[n] ? 'red' : 'black';
  }

  function evalBetMultiplier(betKey, num) {
    if (betKey.indexOf('num:') === 0) {
      return Number(betKey.slice(4)) === num ? 36 : 0;
    }
    if (num === 0) return 0; // Zero loses outside bets in standard single-zero roulette
    if (betKey === 'red') return RED_SET[num] ? 2 : 0;
    if (betKey === 'black') return !RED_SET[num] ? 2 : 0;
    if (betKey === 'even') return num % 2 === 0 ? 2 : 0;
    if (betKey === 'odd') return num % 2 === 1 ? 2 : 0;
    if (betKey === 'low') return num >= 1 && num <= 18 ? 2 : 0;
    if (betKey === 'high') return num >= 19 && num <= 36 ? 2 : 0;
    if (betKey === 'doz1') return num >= 1 && num <= 12 ? 3 : 0;
    if (betKey === 'doz2') return num >= 13 && num <= 24 ? 3 : 0;
    if (betKey === 'doz3') return num >= 25 && num <= 36 ? 3 : 0;
    if (betKey === 'col1') return num % 3 === 1 ? 3 : 0;
    if (betKey === 'col2') return num % 3 === 2 ? 3 : 0;
    if (betKey === 'col3') return num % 3 === 0 ? 3 : 0;
    return 0;
  }

  window.Kasik.Games.Roulette = {
    init: function (app) {
      var canvas = document.getElementById('roulette-canvas');
      var ctx = canvas.getContext('2d');
      var tableEl = document.getElementById('roulette-table');
      var totalBetEl = document.getElementById('roulette-total-bet');
      var badgeEl = document.getElementById('roulette-result-badge');
      var recentEl = document.getElementById('roulette-recent');

      var clearBtn = document.getElementById('roulette-clear-btn');
      var rebetBtn = document.getElementById('roulette-rebet-btn');
      var doubleBtn = document.getElementById('roulette-double-btn');
      var spinBtn = document.getElementById('roulette-spin-btn');

      var selectedChip = 10;
      var bets = {};
      var lastBets = {};
      var spinning = false;
      var wheelAngle = 0;
      var ballAngle = 0;
      var ballRadius = 152;
      var showBall = false;

      function getTotalBet() {
        return Object.keys(bets).reduce(function (sum, k) { return sum + bets[k]; }, 0);
      }

      function renderRecent() {
        var list = window.Kasik.Storage.getState().rouletteRecent;
        recentEl.innerHTML = list.map(function (n) {
          return '<span class="r-pill ' + getColor(n) + '">' + n + '</span>';
        }).join('');
      }

      function updateBetBadges() {
        tableEl.querySelectorAll('.r-cell').forEach(function (cell) {
          var key = cell.dataset.bet;
          var old = cell.querySelector('.r-bet-badge');
          if (old) old.remove();
          if (bets[key]) {
            var b = document.createElement('span');
            b.className = 'r-bet-badge';
            b.textContent = bets[key] >= 1000 ? (bets[key] / 1000).toFixed(1).replace(/\.0$/, '') + 'K' : bets[key];
            cell.appendChild(b);
          }
        });
        totalBetEl.textContent = window.Kasik.Storage.formatNC(getTotalBet()) + ' NC';
      }

      function buildTable() {
        var html = '<div class="roulette-table-inner">';
        html += '<div class="r-grid-main">';
        html += '<button class="r-cell r-zero" data-bet="num:0" style="grid-column:1;grid-row:1/4">0</button>';

        // 3 rows: top=3,6..36; mid=2,5..35; bot=1,4..34
        for (var row = 0; row < 3; row++) {
          var modTarget = 3 - row; // row 0 -> 3 (mod 0), row 1 -> 2, row 2 -> 1
          for (var col = 0; col < 12; col++) {
            var num = col * 3 + modTarget;
            var color = getColor(num);
            html += '<button class="r-cell ' + color + '" data-bet="num:' + num + '" style="grid-column:' + (col + 2) + ';grid-row:' + (row + 1) + '">' + num + '</button>';
          }
          var colKey = row === 0 ? 'col3' : row === 1 ? 'col2' : 'col1';
          html += '<button class="r-cell outside" data-bet="' + colKey + '" style="grid-column:14;grid-row:' + (row + 1) + '">2:1</button>';
        }
        html += '</div>';

        html += '<div class="r-grid-dozens">';
        html += '<button class="r-cell outside" data-bet="doz1">1–12</button>';
        html += '<button class="r-cell outside" data-bet="doz2">13–24</button>';
        html += '<button class="r-cell outside" data-bet="doz3">25–36</button>';
        html += '</div>';

        html += '<div class="r-grid-even">';
        html += '<button class="r-cell outside" data-bet="low">1–18</button>';
        html += '<button class="r-cell outside" data-bet="even">Чёт</button>';
        html += '<button class="r-cell red" data-bet="red">Красн.</button>';
        html += '<button class="r-cell black" data-bet="black">Чёрн.</button>';
        html += '<button class="r-cell outside" data-bet="odd">Нечёт</button>';
        html += '<button class="r-cell outside" data-bet="high">19–36</button>';
        html += '</div>';
        html += '</div>';

        tableEl.innerHTML = html;

        tableEl.querySelectorAll('.r-cell').forEach(function (cell) {
          cell.addEventListener('click', function () {
            if (spinning) return;
            var key = cell.dataset.bet;
            if (!window.Kasik.Storage.canAfford(selectedChip)) {
              app.toast('Недостаточно NC для фишки!', 'error');
              return;
            }
            window.Kasik.Storage.debit(selectedChip);
            bets[key] = (bets[key] || 0) + selectedChip;
            window.Kasik.Sound.chip();
            updateBetBadges();
          });

          cell.addEventListener('contextmenu', function (e) {
            e.preventDefault();
            if (spinning) return;
            var key = cell.dataset.bet;
            if (bets[key]) {
              window.Kasik.Storage.credit(bets[key]);
              delete bets[key];
              window.Kasik.Sound.click();
              updateBetBadges();
            }
          });
        });
      }

      function drawWheel() {
        var w = canvas.width;
        var h = canvas.height;
        var cx = w / 2;
        var cy = h / 2;
        var outerR = 176;
        var innerR = 104;
        var slice = (Math.PI * 2) / WHEEL_ORDER.length;

        ctx.clearRect(0, 0, w, h);

        // Outer neon rim
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, outerR + 8, 0, Math.PI * 2);
        ctx.fillStyle = '#090e1f';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#00f0ff';
        ctx.stroke();
        ctx.restore();

        // Pockets
        for (var i = 0; i < WHEEL_ORDER.length; i++) {
          var num = WHEEL_ORDER[i];
          var startA = wheelAngle + i * slice - slice / 2;
          var endA = startA + slice;

          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.arc(cx, cy, outerR, startA, endA);
          ctx.closePath();
          ctx.fillStyle = num === 0 ? '#059669' : (RED_SET[num] ? '#be123c' : '#0f172a');
          ctx.fill();
          ctx.lineWidth = 1;
          ctx.strokeStyle = 'rgba(255,255,255,0.28)';
          ctx.stroke();

          // Number label
          var midA = startA + slice / 2;
          ctx.save();
          ctx.translate(cx + Math.cos(midA) * (outerR - 20), cy + Math.sin(midA) * (outerR - 20));
          ctx.rotate(midA + Math.PI / 2);
          ctx.fillStyle = '#f8fafc';
          ctx.font = 'bold 11px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(num), 0, 0);
          ctx.restore();
        }

        // Inner track circle
        ctx.beginPath();
        ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
        ctx.fillStyle = '#070b18';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#a855f7';
        ctx.stroke();

        // Center hub
        var grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 46);
        grad.addColorStop(0, '#00f0ff');
        grad.addColorStop(1, '#1e1b4b');
        ctx.beginPath();
        ctx.arc(cx, cy, 44, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();

        // Cross spokes
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 2;
        for (var s = 0; s < 4; s++) {
          var sa = wheelAngle + (s * Math.PI) / 2;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(sa) * 44, cy + Math.sin(sa) * 44);
          ctx.lineTo(cx + Math.cos(sa) * innerR, cy + Math.sin(sa) * innerR);
          ctx.stroke();
        }

        // Ball
        if (showBall) {
          var bx = cx + Math.cos(ballAngle) * ballRadius;
          var by = cy + Math.sin(ballAngle) * ballRadius;
          ctx.save();
          ctx.beginPath();
          ctx.arc(bx, by, 7, 0, Math.PI * 2);
          ctx.fillStyle = '#ffffff';
          ctx.shadowColor = '#00f0ff';
          ctx.shadowBlur = 12;
          ctx.fill();
          ctx.restore();
        }
      }

      function clearHighlights() {
        tableEl.querySelectorAll('.winner-highlight').forEach(function (el) {
          el.classList.remove('winner-highlight');
        });
      }

      document.querySelectorAll('#roulette-chips .casino-chip').forEach(function (btn) {
        btn.addEventListener('click', function () {
          document.querySelectorAll('#roulette-chips .casino-chip').forEach(function (b) { b.classList.remove('active'); });
          btn.classList.add('active');
          selectedChip = Number(btn.dataset.chip);
          window.Kasik.Sound.click();
        });
      });

      clearBtn.addEventListener('click', function () {
        if (spinning) return;
        var total = getTotalBet();
        if (total > 0) {
          window.Kasik.Storage.credit(total);
          bets = {};
          updateBetBadges();
          window.Kasik.Sound.click();
        }
      });

      rebetBtn.addEventListener('click', function () {
        if (spinning) return;
        var keys = Object.keys(lastBets);
        if (!keys.length) {
          app.toast('Нет предыдущей ставки', 'error');
          return;
        }
        var need = keys.reduce(function (s, k) { return s + lastBets[k]; }, 0);
        if (!window.Kasik.Storage.canAfford(need)) {
          app.toast('Недостаточно NC для повтора ставки', 'error');
          return;
        }
        window.Kasik.Storage.debit(need);
        keys.forEach(function (k) {
          bets[k] = (bets[k] || 0) + lastBets[k];
        });
        window.Kasik.Sound.chip();
        updateBetBadges();
      });

      doubleBtn.addEventListener('click', function () {
        if (spinning) return;
        var total = getTotalBet();
        if (total <= 0) return;
        if (!window.Kasik.Storage.canAfford(total)) {
          app.toast('Недостаточно NC для удвоения', 'error');
          return;
        }
        window.Kasik.Storage.debit(total);
        Object.keys(bets).forEach(function (k) { bets[k] *= 2; });
        window.Kasik.Sound.chip();
        updateBetBadges();
      });

      spinBtn.addEventListener('click', function () {
        if (spinning) return;
        var totalBet = getTotalBet();
        if (totalBet <= 0) {
          app.toast('Поставьте хотя бы одну фишку на стол', 'error');
          return;
        }

        spinning = true;
        spinBtn.disabled = true;
        clearBtn.disabled = true;
        rebetBtn.disabled = true;
        doubleBtn.disabled = true;
        clearHighlights();

        lastBets = Object.assign({}, bets);

        var winIdx = Math.floor(Math.random() * WHEEL_ORDER.length);
        var winNum = WHEEL_ORDER[winIdx];
        var slice = (Math.PI * 2) / WHEEL_ORDER.length;

        var startWheel = wheelAngle;
        var wheelDelta = Math.PI * 2 * 4 + Math.random() * Math.PI * 2;
        var finalWheel = startWheel + wheelDelta;

        // Exact pocket angle at the end of animation
        var targetBallFinal = finalWheel + winIdx * slice;
        var startBall = ballAngle;
        // Spin ball counter-clockwise several turns toward targetBallFinal
        var spinsBack = Math.PI * 2 * 8;
        var finalBall = targetBallFinal - spinsBack;
        while (finalBall > startBall - Math.PI * 2 * 6) {
          finalBall -= Math.PI * 2;
        }

        showBall = true;
        var duration = 3600;
        var startTime = performance.now();
        var lastTickStep = 0;

        function easeOutCubic(t) {
          return 1 - Math.pow(1 - t, 3);
        }

        function animate(now) {
          var elapsed = now - startTime;
          var t = Math.min(1, elapsed / duration);
          var ease = easeOutCubic(t);

          wheelAngle = startWheel + (finalWheel - startWheel) * ease;
          ballAngle = startBall + (finalBall - startBall) * ease;
          // Spiral ball inward in second half
          var dropT = t < 0.45 ? 0 : (t - 0.45) / 0.55;
          ballRadius = 158 - easeOutCubic(dropT) * 34;

          var tickStep = Math.floor(ease * 38);
          if (tickStep > lastTickStep) {
            lastTickStep = tickStep;
            window.Kasik.Sound.spinTick();
          }

          drawWheel();

          if (t < 1) {
            requestAnimationFrame(animate);
          } else {
            finishSpin(winNum, totalBet);
          }
        }

        requestAnimationFrame(animate);
      });

      function finishSpin(winNum, totalBet) {
        var payout = 0;
        Object.keys(bets).forEach(function (k) {
          var mult = evalBetMultiplier(k, winNum);
          if (mult > 0) payout += bets[k] * mult;
        });

        var color = getColor(winNum);
        badgeEl.textContent = String(winNum);
        badgeEl.className = 'roulette-badge ' + color;

        var winCell = tableEl.querySelector('[data-bet="num:' + winNum + '"]');
        if (winCell) winCell.classList.add('winner-highlight');

        if (payout > 0) {
          window.Kasik.Storage.credit(payout);
          app.toast('Выпало ' + winNum + '! Выигрыш +' + window.Kasik.Storage.formatNC(payout) + ' NC', 'win');
          if (payout >= totalBet * 5) window.Kasik.Sound.bigWin();
          else window.Kasik.Sound.win();
        } else {
          app.toast('Выпало ' + winNum + '. Попробуйте ещё!', 'error');
          window.Kasik.Sound.lose();
        }

        window.Kasik.Storage.pushRouletteRecent(winNum);
        window.Kasik.Storage.recordRound({
          game: 'Рулетка',
          bet: totalBet,
          payout: payout,
          resultLabel: 'Число ' + winNum + (color === 'red' ? ' (Красн.)' : color === 'black' ? ' (Чёрн.)' : ' (Зеро)'),
          isWin: payout > 0
        });

        renderRecent();
        bets = {};
        updateBetBadges();

        spinning = false;
        spinBtn.disabled = false;
        clearBtn.disabled = false;
        rebetBtn.disabled = false;
        doubleBtn.disabled = false;
      }

      buildTable();
      drawWheel();
      renderRecent();
      updateBetBadges();
    }
  };
})();
