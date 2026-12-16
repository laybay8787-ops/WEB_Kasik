(function () {
  window.Kasik = window.Kasik || {};
  window.Kasik.Games = window.Kasik.Games || {};

  var SUITS = [
    { sym: '♠', red: false },
    { sym: '♥', red: true },
    { sym: '♦', red: true },
    { sym: '♣', red: false }
  ];
  var RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

  function createShoe() {
    var deck = [];
    for (var d = 0; d < 6; d++) {
      for (var s = 0; s < SUITS.length; s++) {
        for (var r = 0; r < RANKS.length; r++) {
          deck.push({ rank: RANKS[r], suit: SUITS[s].sym, red: SUITS[s].red });
        }
      }
    }
    for (var i = deck.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = deck[i];
      deck[i] = deck[j];
      deck[j] = tmp;
    }
    return deck;
  }

  function calcScore(hand) {
    var total = 0;
    var aces = 0;
    for (var i = 0; i < hand.length; i++) {
      var r = hand[i].rank;
      if (r === 'A') {
        aces += 1;
        total += 11;
      } else if (r === 'K' || r === 'Q' || r === 'J') {
        total += 10;
      } else {
        total += Number(r);
      }
    }
    while (total > 21 && aces > 0) {
      total -= 10;
      aces -= 1;
    }
    return total;
  }

  function renderCard(card, hidden) {
    if (hidden) {
      return '<div class="playing-card back" aria-label="Скрытая карта"></div>';
    }
    return (
      '<div class="playing-card' + (card.red ? ' red' : '') + '">' +
        '<div class="card-corner">' + card.rank + '<br>' + card.suit + '</div>' +
        '<div class="card-center">' + card.suit + '</div>' +
        '<div class="card-corner bottom">' + card.rank + '<br>' + card.suit + '</div>' +
      '</div>'
    );
  }

  window.Kasik.Games.Blackjack = {
    init: function (app) {
      var dealerCardsEl = document.getElementById('bj-dealer-cards');
      var playerCardsEl = document.getElementById('bj-player-cards');
      var dealerScoreEl = document.getElementById('bj-dealer-score');
      var playerScoreEl = document.getElementById('bj-player-score');
      var statusPill = document.getElementById('bj-status-pill');

      var betInput = document.getElementById('bj-bet');
      var betControls = document.getElementById('bj-bet-controls');
      var dealBtn = document.getElementById('bj-deal-btn');
      var hitBtn = document.getElementById('bj-hit-btn');
      var standBtn = document.getElementById('bj-stand-btn');
      var doubleBtn = document.getElementById('bj-double-btn');

      var shoe = createShoe();
      var dealerHand = [];
      var playerHand = [];
      var activeBet = 0;
      var inRound = false;
      var revealDealer = false;

      function drawCard() {
        if (shoe.length < 30) shoe = createShoe();
        return shoe.pop();
      }

      function setStatus(text, tone) {
        statusPill.textContent = text;
        statusPill.className = 'status-pill' + (tone ? ' ' + tone : '');
      }

      function renderHands() {
        dealerCardsEl.innerHTML = dealerHand.map(function (c, idx) {
          return renderCard(c, !revealDealer && idx === 1);
        }).join('');
        playerCardsEl.innerHTML = playerHand.map(function (c) {
          return renderCard(c, false);
        }).join('');

        playerScoreEl.textContent = String(calcScore(playerHand));
        if (revealDealer) {
          dealerScoreEl.textContent = String(calcScore(dealerHand));
        } else if (dealerHand.length > 0) {
          dealerScoreEl.textContent = String(calcScore([dealerHand[0]])) + ' + ?';
        } else {
          dealerScoreEl.textContent = '0';
        }
      }

      function setRoundButtons(active) {
        dealBtn.classList.toggle('hidden', active);
        hitBtn.classList.toggle('hidden', !active);
        standBtn.classList.toggle('hidden', !active);
        doubleBtn.classList.toggle('hidden', !active);
        betInput.disabled = active;
        betControls.style.opacity = active ? '0.55' : '1';
      }

      function finishRound(outcome, payout, label) {
        inRound = false;
        revealDealer = true;
        renderHands();
        setRoundButtons(false);

        if (payout > 0) {
          window.Kasik.Storage.credit(payout);
        }

        if (outcome === 'win' || outcome === 'blackjack') {
          setStatus(label + ' +' + window.Kasik.Storage.formatNC(payout) + ' NC', 'win');
          if (outcome === 'blackjack') window.Kasik.Sound.bigWin();
          else window.Kasik.Sound.win();
        } else if (outcome === 'push') {
          setStatus(label + ' (Возврат ' + window.Kasik.Storage.formatNC(payout) + ' NC)', 'push');
          window.Kasik.Sound.click();
        } else {
          setStatus(label, 'lose');
          window.Kasik.Sound.lose();
        }

        window.Kasik.Storage.recordRound({
          game: 'Блэкджек',
          bet: activeBet,
          payout: payout,
          isWin: outcome === 'win' || outcome === 'blackjack',
          resultLabel: label
        });
      }

      function dealerTurn() {
        revealDealer = true;
        renderHands();
        var pScore = calcScore(playerHand);

        function step() {
          var dScore = calcScore(dealerHand);
          if (dScore < 17) {
            dealerHand.push(drawCard());
            window.Kasik.Sound.card();
            renderHands();
            setTimeout(step, 420);
          } else {
            if (dScore > 21) {
              finishRound('win', activeBet * 2, 'Перебор у дилера!');
            } else if (pScore > dScore) {
              finishRound('win', activeBet * 2, 'Победа! ' + pScore + ' против ' + dScore);
            } else if (pScore < dScore) {
              finishRound('lose', 0, 'Дилер выиграл: ' + dScore + ' против ' + pScore);
            } else {
              finishRound('push', activeBet, 'Ничья (' + pScore + ')');
            }
          }
        }

        setTimeout(step, 350);
      }

      function getBet() {
        var val = Math.floor(Number(betInput.value) || 0);
        if (val < 10) val = 10;
        betInput.value = val;
        return val;
      }

      dealBtn.addEventListener('click', function () {
        if (inRound) return;
        var bet = getBet();
        if (!window.Kasik.Storage.canAfford(bet)) {
          app.toast('Недостаточно NC для ставки!', 'error');
          return;
        }

        window.Kasik.Storage.debit(bet);
        activeBet = bet;
        inRound = true;
        revealDealer = false;
        dealerHand = [drawCard(), drawCard()];
        playerHand = [drawCard(), drawCard()];

        window.Kasik.Sound.card();
        renderHands();
        setRoundButtons(true);
        doubleBtn.disabled = !window.Kasik.Storage.canAfford(activeBet);
        setStatus('Ваш ход: Ещё, Хватит или Удвоить', '');

        var pScore = calcScore(playerHand);
        var dScore = calcScore(dealerHand);

        if (pScore === 21 || dScore === 21) {
          if (pScore === 21 && dScore === 21) {
            finishRound('push', activeBet, 'Двойной Блэкджек! Ничья');
          } else if (pScore === 21) {
            finishRound('blackjack', Math.round(activeBet * 2.5), 'БЛЭКДЖЕК 3:2!');
          } else {
            finishRound('lose', 0, 'У дилера Блэкджек');
          }
        }
      });

      hitBtn.addEventListener('click', function () {
        if (!inRound) return;
        playerHand.push(drawCard());
        window.Kasik.Sound.card();
        doubleBtn.disabled = true;
        renderHands();

        var pScore = calcScore(playerHand);
        if (pScore > 21) {
          finishRound('lose', 0, 'Перебор (' + pScore + ')');
        } else if (pScore === 21) {
          hitBtn.disabled = true;
          standBtn.disabled = true;
          dealerTurn();
          hitBtn.disabled = false;
          standBtn.disabled = false;
        }
      });

      standBtn.addEventListener('click', function () {
        if (!inRound) return;
        window.Kasik.Sound.click();
        hitBtn.disabled = true;
        standBtn.disabled = true;
        doubleBtn.disabled = true;
        dealerTurn();
        hitBtn.disabled = false;
        standBtn.disabled = false;
      });

      doubleBtn.addEventListener('click', function () {
        if (!inRound || playerHand.length !== 2) return;
        if (!window.Kasik.Storage.canAfford(activeBet)) {
          app.toast('Недостаточно NC для удвоения!', 'error');
          return;
        }
        window.Kasik.Storage.debit(activeBet);
        activeBet *= 2;
        playerHand.push(drawCard());
        window.Kasik.Sound.chip();
        renderHands();

        var pScore = calcScore(playerHand);
        if (pScore > 21) {
          finishRound('lose', 0, 'Перебор после удвоения (' + pScore + ')');
        } else {
          dealerTurn();
        }
      });

      document.querySelectorAll('[data-bj-preset]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          if (inRound) return;
          betInput.value = btn.getAttribute('data-bj-preset');
          window.Kasik.Sound.click();
        });
      });

      document.querySelectorAll('[data-bj-mod]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          if (inRound) return;
          betInput.value = getBet() * 2;
          window.Kasik.Sound.click();
        });
      });

      renderHands();
    }
  };
})();
