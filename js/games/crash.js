(function () {
  window.Kasik = window.Kasik || {};
  window.Kasik.Games = window.Kasik.Games || {};

  function generateCrashPoint() {
    var r = Math.random();
    if (r < 0.03) return 1.00;
    var val = 0.97 / (1 - r);
    return Math.min(100, Math.max(1.01, Math.floor(val * 100) / 100));
  }

  window.Kasik.Games.Crash = {
    init: function (app) {
      var canvas = document.getElementById('crash-canvas');
      var ctx = canvas.getContext('2d');
      var betInput = document.getElementById('crash-bet');
      var autoCashInput = document.getElementById('crash-autocash');
      var clearAutoBtn = document.getElementById('crash-clear-auto');
      var actionBtn = document.getElementById('crash-action-btn');
      var overlayEl = document.getElementById('crash-multiplier-overlay');
      var multValueEl = document.getElementById('crash-mult-value');
      var multStatusEl = document.getElementById('crash-mult-status');
      var potentialEl = document.getElementById('crash-potential');
      var pillsEl = document.getElementById('crash-history-pills');

      var running = false;
      var activeBet = 0;
      var crashPoint = 1.00;
      var currentMult = 1.00;
      var startTime = 0;
      var rafId = null;
      var points = [];

      function renderPills() {
        var list = window.Kasik.Storage.getState().crashRecent;
        pillsEl.innerHTML = list.map(function (m) {
          var cls = m < 1.5 ? 'low' : m < 3 ? 'mid' : 'high';
          return '<span class="crash-pill ' + cls + ' mono">' + m.toFixed(2) + '×</span>';
        }).join('');
      }

      function getBet() {
        var val = Math.floor(Number(betInput.value) || 0);
        if (val < 10) val = 10;
        betInput.value = val;
        return val;
      }

      function drawChart(crashed, cashed) {
        var w = canvas.width;
        var h = canvas.height;
        ctx.clearRect(0, 0, w, h);

        // Background grid
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
        ctx.lineWidth = 1;
        for (var gx = 60; gx < w; gx += 80) {
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          ctx.lineTo(gx, h);
          ctx.stroke();
        }
        for (var gy = 40; gy < h; gy += 70) {
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.lineTo(w, gy);
          ctx.stroke();
        }

        if (points.length < 2) return;

        var maxT = Math.max(4, points[points.length - 1].t * 1.12);
        var maxM = Math.max(2, currentMult * 1.15);

        var lineColor = crashed ? '#f43f5e' : cashed ? '#10b981' : '#00f0ff';

        ctx.save();
        ctx.beginPath();
        for (var i = 0; i < points.length; i++) {
          var px = 30 + (points[i].t / maxT) * (w - 60);
          var py = h - 30 - ((points[i].m - 1) / (maxM - 1)) * (h - 60);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.strokeStyle = lineColor;
        ctx.lineWidth = 4;
        ctx.shadowColor = lineColor;
        ctx.shadowBlur = 16;
        ctx.stroke();

        // Fill under curve
        var last = points[points.length - 1];
        var lastX = 30 + (last.t / maxT) * (w - 60);
        var lastY = h - 30 - ((last.m - 1) / (maxM - 1)) * (h - 60);

        ctx.lineTo(lastX, h - 30);
        ctx.lineTo(30, h - 30);
        ctx.closePath();
        var grad = ctx.createLinearGradient(0, 30, 0, h - 30);
        grad.addColorStop(0, crashed ? 'rgba(244, 63, 94, 0.25)' : cashed ? 'rgba(16, 185, 129, 0.25)' : 'rgba(0, 240, 255, 0.22)');
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.shadowBlur = 0;
        ctx.fillStyle = grad;
        ctx.fill();

        // Rocket dot
        ctx.beginPath();
        ctx.arc(lastX, lastY, 6, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.restore();
      }

      function cashOut() {
        if (!running) return;
        running = false;
        if (rafId) cancelAnimationFrame(rafId);

        var payout = Math.round(activeBet * currentMult);
        window.Kasik.Storage.credit(payout);
        window.Kasik.Storage.pushCrashRecent(crashPoint);
        window.Kasik.Storage.recordRound({
          game: 'Краш',
          bet: activeBet,
          payout: payout,
          isWin: true,
          resultLabel: 'Кэшаут ' + currentMult.toFixed(2) + '× (краш ' + crashPoint.toFixed(2) + '×)'
        });

        overlayEl.className = 'crash-overlay cashed';
        multValueEl.textContent = currentMult.toFixed(2) + '×';
        multStatusEl.textContent = 'Забрано +' + window.Kasik.Storage.formatNC(payout) + ' NC (краш ' + crashPoint.toFixed(2) + '×)';
        potentialEl.textContent = window.Kasik.Storage.formatNC(payout) + ' NC';
        drawChart(false, true);

        if (currentMult >= 3) window.Kasik.Sound.bigWin();
        else window.Kasik.Sound.win();

        app.toast('Кэшаут на ' + currentMult.toFixed(2) + '×! +' + window.Kasik.Storage.formatNC(payout) + ' NC', 'win');
        resetButton();
        renderPills();
      }

      function triggerCrash() {
        running = false;
        if (rafId) cancelAnimationFrame(rafId);
        currentMult = crashPoint;

        window.Kasik.Storage.pushCrashRecent(crashPoint);
        window.Kasik.Storage.recordRound({
          game: 'Краш',
          bet: activeBet,
          payout: 0,
          isWin: false,
          resultLabel: 'Краш на ' + crashPoint.toFixed(2) + '×'
        });

        overlayEl.className = 'crash-overlay crashed';
        multValueEl.textContent = crashPoint.toFixed(2) + '×';
        multStatusEl.textContent = 'CRASHED!';
        potentialEl.textContent = '0 NC';
        drawChart(true, false);
        window.Kasik.Sound.lose();
        resetButton();
        renderPills();
      }

      function resetButton() {
        actionBtn.textContent = 'СТАРТ РАУНДА';
        actionBtn.className = 'btn btn-primary btn-lg btn-block';
        betInput.disabled = false;
        autoCashInput.disabled = false;
      }

      function startRound() {
        if (running) {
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
        crashPoint = generateCrashPoint();
        currentMult = 1.00;
        points = [{ t: 0, m: 1.00 }];
        running = true;
        startTime = performance.now();

        betInput.disabled = true;
        autoCashInput.disabled = true;
        overlayEl.className = 'crash-overlay';
        multStatusEl.textContent = 'В полёте...';
        actionBtn.className = 'btn btn-emerald btn-lg btn-block';
        window.Kasik.Sound.click();

        var autoTarget = Number(autoCashInput.value);
        var hasAuto = Number.isFinite(autoTarget) && autoTarget >= 1.10;

        function tick(now) {
          if (!running) return;
          var sec = (now - startTime) / 1000;
          currentMult = Math.floor(Math.exp(0.085 * sec) * 100) / 100;
          if (currentMult < 1.00) currentMult = 1.00;

          if (hasAuto && currentMult >= autoTarget && autoTarget <= crashPoint) {
            currentMult = autoTarget;
            points.push({ t: sec, m: currentMult });
            cashOut();
            return;
          }

          if (currentMult >= crashPoint) {
            points.push({ t: sec, m: crashPoint });
            triggerCrash();
            return;
          }

          points.push({ t: sec, m: currentMult });
          if (points.length > 260) {
            points = points.filter(function (_, i) { return i % 2 === 0 || i === points.length - 1; });
          }

          var curWin = Math.round(activeBet * currentMult);
          multValueEl.textContent = currentMult.toFixed(2) + '×';
          potentialEl.textContent = window.Kasik.Storage.formatNC(curWin) + ' NC';
          actionBtn.textContent = 'ЗАБРАТЬ ' + window.Kasik.Storage.formatNC(curWin) + ' NC';
          drawChart(false, false);

          rafId = requestAnimationFrame(tick);
        }

        rafId = requestAnimationFrame(tick);
      }

      actionBtn.addEventListener('click', startRound);

      clearAutoBtn.addEventListener('click', function () {
        if (!running) autoCashInput.value = '';
      });

      document.querySelectorAll('[data-crash-mod]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          if (running) return;
          var b = getBet();
          betInput.value = btn.getAttribute('data-crash-mod') === 'half' ? Math.max(10, Math.floor(b / 2)) : b * 2;
        });
      });

      document.querySelectorAll('[data-crash-preset]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          if (running) return;
          betInput.value = btn.getAttribute('data-crash-preset');
        });
      });

      renderPills();
      drawChart(false, false);
    }
  };
})();
