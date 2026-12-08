(function(){
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Scroll reveals
  var reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !reduce) {
    reveals.forEach(function(el){
      if (el.getBoundingClientRect().top > innerHeight * 0.9) el.classList.add('pending');
    });
    var io = new IntersectionObserver(function(es){
      es.forEach(function(e){ if (e.isIntersecting){ e.target.classList.remove('pending'); e.target.classList.add('in'); io.unobserve(e.target); } });
    }, {threshold:0.15});
    reveals.forEach(function(el){ io.observe(el); });
  } else {
    reveals.forEach(function(el){ el.classList.add('in'); });
  }

  // Streak (device only)
  function today(){ var d=new Date(); return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate(); }
  function readDays(){ try { return JSON.parse(localStorage.getItem('sw_days')||'[]'); } catch(e){ return []; } }
  var streakEl = document.getElementById('streak'), streakN = document.getElementById('streak-n');
  function showStreak(){
    var days = readDays();
    if (!days.length || !streakEl) return;
    streakEl.hidden = false;
    streakN.textContent = "You've shown up " + days.length + (days.length===1 ? ' day' : ' days');
  }
  function markShownUp(){
    var days = readDays(), t = today();
    if (days.indexOf(t) === -1) { days.push(t); try { localStorage.setItem('sw_days', JSON.stringify(days)); } catch(e){} }
    showStreak();
  }
  showStreak();

  // Small-win picker
  var WINS = [
    ['🚶','Step outside for 5 min'],['💧','Drink a glass of water'],['💬','Text a mate'],['🛏️','Make the bed'],
    ['🚿','Have a shower'],['☀️','Open the curtains'],['🎵','Play a favourite song'],['🍎','Eat some fruit'],
    ['🧘','Stretch for 2 minutes'],['☕','Make a cuppa'],['🧺','Put one load of washing on'],['📖','Read a few pages'],
    ['🌱','Water a plant'],['📝','Write down one good thing']
  ];
  var CHEERS = [
    'Love it. That counts as a win! 🎉',
    'Nice one! Small steps add up.',
    'Yes! That\'s a great little win for today.',
    'Brilliant pick. You\'ve got this.',
    'That\'s a win in the bag. Well done for choosing it!'
  ];
  var grid = document.getElementById('win-grid'), cheer = document.getElementById('cheer');
  var shown = [], order = [];
  function shuffleArr(a){ for (var i=a.length-1;i>0;i--){ var j=Math.floor(Math.random()*(i+1)); var t=a[i]; a[i]=a[j]; a[j]=t; } return a; }
  function render(){
    grid.innerHTML = '';
    shown.forEach(function(w){
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'win'; b.setAttribute('aria-pressed','false');
      b.innerHTML = '<span class="e" aria-hidden="true">'+w[0]+'</span><span>'+w[1]+'</span><span class="tick" aria-hidden="true">✓</span>';
      b.addEventListener('click', function(){
        var on = b.getAttribute('aria-pressed') === 'true';
        b.setAttribute('aria-pressed', on ? 'false' : 'true');
        if (!on) {
          cheer.textContent = CHEERS[Math.floor(Math.random()*CHEERS.length)];
          confetti(b);
          markShownUp();
        }
      });
      grid.appendChild(b);
    });
  }
  function nextFour(){
    if (order.length < 4) { var pool = WINS.filter(function(w){ return shown.indexOf(w)===-1; }); var rest = shuffleArr(shown.slice()); order = shuffleArr(pool).concat(rest); } // no duplicates within a set
    shown = order.splice(0,4);
    render();
  }
  if (grid) { nextFour(); document.getElementById('shuffle').addEventListener('click', function(){ nextFour(); cheer.textContent=''; }); }

  // Light confetti (canvas, short-lived)
  var cv = document.getElementById('confetti'), parts = [], raf = null;
  function confetti(from){
    if (reduce || !cv) return;
    var r = from.getBoundingClientRect();
    var ox = r.left + r.width/2, oy = r.top + r.height/2;
    var colors = ['#e0562b','#ffc857','#ff9a8b','#2f6f62','#ff7f50','#fff'];
    cv.hidden = false;
    cv.width = innerWidth; cv.height = innerHeight;
    for (var i=0;i<36;i++){
      var a = Math.random()*Math.PI*2, sp = 3+Math.random()*6;
      parts.push({x:ox,y:oy,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp-4,s:5+Math.random()*5,c:colors[i%colors.length],rot:Math.random()*6,vr:(Math.random()-.5)*.3,life:1});
    }
    if (!raf) raf = requestAnimationFrame(tick);
  }
  function tick(){
    var ctx = cv.getContext('2d');
    ctx.clearRect(0,0,cv.width,cv.height);
    parts = parts.filter(function(p){ return p.life > 0 && p.y < cv.height + 20; });
    parts.forEach(function(p){
      p.vy += 0.22; p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.life -= 0.016;
      ctx.save(); ctx.globalAlpha = Math.max(p.life,0); ctx.translate(p.x,p.y); ctx.rotate(p.rot);
      ctx.fillStyle = p.c; ctx.fillRect(-p.s/2,-p.s/2,p.s,p.s*0.6); ctx.restore();
    });
    if (parts.length) { raf = requestAnimationFrame(tick); } else { raf = null; cv.hidden = true; }
  }

  // Mood check-in
  var RESP = [
    ['That sounds really heavy. Thank you for being honest. You don\'t have to get through it alone, and it\'s okay to reach out to someone right now.', true],
    ['Sorry it\'s a bit low today. Be gentle with yourself. Even one tiny thing, like a glass of water, is enough.', true],
    ['Okay is okay. Some days are just okay, and that\'s fine.', false],
    ['Nice! Pretty good is worth noticing. What\'s one thing that helped today?', false],
    ['Love that! Enjoy it, and maybe share a bit of that good feeling with someone.', false]
  ];
  var out = document.getElementById('mood-out');
  document.querySelectorAll('.mood').forEach(function(b){
    b.addEventListener('click', function(){
      document.querySelectorAll('.mood').forEach(function(x){ x.setAttribute('aria-pressed','false'); });
      b.setAttribute('aria-pressed','true');
      var r = RESP[+b.dataset.m];
      var html = '<p style="margin:0">'+r[0]+'</p>';
      if (r[1]) {
        html += '<div class="support"><strong>If you need to talk to someone:</strong> Lifeline <a href="tel:131114">13 11 14</a> (text <a href="sms:0477131114">0477 13 11 14</a>), Suicide Call Back Service <a href="tel:1300659467">1300 659 467</a>, Beyond Blue <a href="tel:1300224636">1300 22 4636</a>. In danger? Call <a href="tel:000">000</a>.</div>';
      }
      out.innerHTML = html;
      markShownUp();
    });
  });
})();
