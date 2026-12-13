/* المكتبة الإسلامية نور القرآن ٢٫٠ — منطق التطبيق. بدون مكتبات خارجية. يعمل من file:// داخل التطبيق ومن الويب. */
(function () {
  'use strict';

  var VERSION = '2.0';
  var BUILD = 20;

  var CONTENT = window.__CONTENT || { config: {}, packs: {} };
  var config = JSON.parse(JSON.stringify(CONTENT.config || {}));
  var packs = JSON.parse(JSON.stringify(CONTENT.packs || {}));
  var pendingConfig = null;

  var mainEl = document.getElementById('main');
  var statusEl = document.getElementById('status');
  var alertEl = document.getElementById('alert');
  var audioEl = document.getElementById('audio');
  var backBtn = document.getElementById('backBtn');
  var settingsBtn = document.getElementById('settingsBtn');

  var current = 'hub';
  var mushaf = null;
  var tafsirData = null;
  var cum = null;
  var quran = { surah: 1, ayah: 1, mode: 'single' };
  var listen = { surah: 1 };
  var player = { kind: null, surah: 0, ayah: 0, continuous: false };
  var built = {};

  /* ---------------- state ---------------- */

  function loadState() {
    var s = null;
    try { s = JSON.parse(localStorage.getItem('noor2_state') || 'null'); } catch (e) { s = null; }
    if (!s || typeof s !== 'object') s = {};
    s.v = 2;
    s.settings = Object.assign({
      textSize: 'm', reciter: 'ar.alafasy', city: 'alexandria',
      lat: null, lon: null, cityLabel: null, method: 'Egyptian'
    }, s.settings || {});
    s.azkar = s.azkar || { date: '', counts: {} };
    s.azkar.counts = s.azkar.counts || {};
    s.wird = s.wird || { date: '', name: '' };
    s.seen = Array.isArray(s.seen) ? s.seen : [];
    s.last = s.last || 'hub';
    return s;
  }

  var state = loadState();

  function save() {
    try { localStorage.setItem('noor2_state', JSON.stringify(state)); }
    catch (e) { warn('تعذر حفظ الإعدادات على الجهاز. المساحة قد تكون ممتلئة.'); }
  }

  /* ---------------- helpers ---------------- */

  function el(tag, cls, txt) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (txt != null) n.textContent = txt;
    return n;
  }
  function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }
  function toAr(n) { return String(n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[+d]; }); }
  function pad3(n) { return String(n).padStart(3, '0'); }
  function announce(msg) { statusEl.textContent = ''; window.setTimeout(function () { statusEl.textContent = msg; }, 40); }
  function warn(msg) { alertEl.textContent = ''; window.setTimeout(function () { alertEl.textContent = msg; }, 40); }
  function todayKey() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }

  function normAr(s) {
    return String(s)
      .replace(/[\u064B-\u0652\u0670\u0640\u06D6-\u06ED\u08F0-\u08FF]/g, '')
      .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627')
      .replace(/\u0649/g, '\u064A')
      .replace(/\u0629/g, '\u0647')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function sections() {
    var list = (config.sections || []).filter(function (s) { return s && s.enabled !== false; });
    list.sort(function (a, b) { return (a.order || 99) - (b.order || 99); });
    return list;
  }
  function reciter() {
    var id = state.settings.reciter;
    var r = (config.reciters || []).filter(function (x) { return x.id === id; })[0];
    return r || (config.reciters || [])[0];
  }
  function cities() { return config.prayer && config.prayer.cities ? config.prayer.cities : []; }
  function cityByKey(k) { return cities().filter(function (c) { return c.key === k; })[0] || cities()[0]; }

  /* ---------------- screen router ---------------- */

  function show(id, opts) {
    opts = opts || {};
    if (pendingConfig) { applyConfig(pendingConfig); pendingConfig = null; }

    var node = document.getElementById('screen-' + id);
    if (!node) {
      node = buildScreen(id);
      mainEl.appendChild(node);
    }
    Array.prototype.forEach.call(mainEl.children, function (c) { c.hidden = (c !== node); });
    node.hidden = false;
    current = id;
    state.last = id;
    save();

    backBtn.hidden = (id === 'hub');
    var h = node.querySelector('h1');
    if (h) {
      if (!h.hasAttribute('tabindex')) h.setAttribute('tabindex', '-1');
      try { h.focus({ preventScroll: true }); } catch (e) { h.focus(); }
    }
    document.title = h ? (h.textContent + ' — المكتبة الإسلامية نور القرآن') : 'المكتبة الإسلامية نور القرآن';
    window.scrollTo(0, 0);

    if (!opts.silent) { try { history.pushState({ s: id }, ''); } catch (e) {} }
    if (opts.announce) announce(opts.announce);
  }

  function buildScreen(id) {
    if (id === 'hub') return renderHub();
    if (id === 'quran') return renderQuran();
    if (id === 'listen') return renderListen();
    if (id === 'prayer') return renderPrayer();
    if (id === 'azkar') return renderAzkar();
    if (id === 'tafsir') return renderTafsir();
    if (id === 'hadith') return renderHadith();
    if (id === 'qudsi') return renderQudsi();
    if (id === 'aqeedah') return renderAqeedah();
    if (id === 'seerah') return renderSeerah();
    if (id === 'manasik') return renderManasik();
    if (id === 'bidaya') return renderBidaya();
    if (id === 'fiqh') return renderFiqh();
    if (id === 'settings') return renderSettings();
    if (id === 'about') return renderAbout();
    return renderHub();
  }

  function shell(id, title, lead) {
    var s = el('section');
    s.id = 'screen-' + id;
    var h = el('h1', null, title);
    h.setAttribute('tabindex', '-1');
    s.appendChild(h);
    if (lead) s.appendChild(el('p', 'lead', lead));
    return s;
  }

  /* ---------------- hub ---------------- */

  function renderHub() {
    var s = shell('hub', 'المكتبة الإسلامية نور القرآن', 'اختر قسمًا. كل الأقسام تعمل مع قارئ الشاشة، ومعظمها يعمل بدون إنترنت.');

    var ul = el('ul', 'plain');
    ul.setAttribute('aria-label', 'أقسام التطبيق');
    sections().forEach(function (sec) {
      var li = el('li');
      var b = el('button', 'section-item');
      b.type = 'button';
      b.appendChild(el('span', 'lbl', sec.label));
      if (sec.hint) b.appendChild(el('span', 'hint', sec.hint));
      b.onclick = function () { show(sec.id); };
      li.appendChild(b);
      ul.appendChild(li);
    });
    s.appendChild(ul);
    if (config.hiddenNote) {
      var note = el('p', 'src', config.hiddenNote);
      s.appendChild(note);
    }

    var foot = el('p', 'footer', 'المكتبة الإسلامية نور القرآن · احمد حسن');
    s.appendChild(foot);
    return s;
  }

  /* ---------------- quran ---------------- */

  function loadMushaf(cb) {
    if (mushaf) { cb(); return; }
    var sc = document.createElement('script');
    sc.src = 'assets/mushaf.js';
    sc.onload = function () {
      mushaf = window.__MUSHAF;
      cum = [];
      var total = 0;
      mushaf.surahs.forEach(function (su) { cum.push(total); total += su.ayahs.length; });
      cb();
    };
    sc.onerror = function () { warn('تعذر تحميل نص المصحف من ملفات التطبيق.'); };
    document.head.appendChild(sc);
  }

  function globalAyah(surah, ayah) { return cum[surah - 1] + ayah; }

  function renderQuran() {
    var s = shell('quran', 'المصحف الشريف', '');
    var holder = el('div');
    s.appendChild(holder);

    function drawLoading() {
      clear(holder);
      holder.appendChild(el('p', 'lead', 'جاري تحضير نص المصحف من داخل التطبيق…'));
    }

    function drawPicker() {
      clear(holder);
      var card = el('div', 'card');
      var lbl = el('label', 'field', 'اختر السورة');
      lbl.setAttribute('for', 'surahSearch');
      card.appendChild(lbl);
      var inp = el('input');
      inp.type = 'search';
      inp.id = 'surahSearch';
      inp.placeholder = 'اكتب اسم السورة أو رقمها';
      card.appendChild(inp);
      var ul = el('ul', 'plain');
      ul.setAttribute('aria-label', 'قائمة السور');
      card.appendChild(ul);
      holder.appendChild(card);

      var gcard = el('div', 'card');
      var glbl = el('label', 'field', 'بحث في آيات المصحف كله');
      glbl.setAttribute('for', 'quranGlobalSearch');
      gcard.appendChild(glbl);
      var ginp = el('input');
      ginp.type = 'search';
      ginp.id = 'quranGlobalSearch';
      ginp.placeholder = 'اكتب كلمة من آية، بدون تشكيل';
      gcard.appendChild(ginp);
      var ginfo = el('p', 'ayah-meta', 'اكتب كلمتين على الأقل لنتائج أدق.');
      gcard.appendChild(ginfo);
      var gul = el('ul', 'plain');
      gul.setAttribute('aria-label', 'نتائج البحث في الآيات');
      gcard.appendChild(gul);
      holder.appendChild(gcard);

      ginp.addEventListener('input', function () {
        clear(gul);
        var q = normAr(ginp.value);
        if (q.length < 2) { ginfo.textContent = 'اكتب كلمتين على الأقل لنتائج أدق.'; return; }
        var found = 0;
        mushaf.surahs.forEach(function (su) {
          if (found >= 50) return;
          su.ayahs.forEach(function (txt, i) {
            if (found >= 50) return;
            if (normAr(txt).indexOf(q) > -1) {
              found++;
              var li = el('li');
              var b = el('button', 'section-item');
              b.type = 'button';
              b.appendChild(el('span', 'lbl', su.name + ' · آية ' + toAr(i + 1)));
              b.appendChild(el('span', 'hint', txt.length > 90 ? txt.slice(0, 90) + '…' : txt));
              b.onclick = function () { quran.surah = su.n; quran.ayah = i + 1; drawReader(); };
              li.appendChild(b);
              gul.appendChild(li);
            }
          });
        });
        ginfo.textContent = found ? ('عدد النتائج: ' + toAr(found) + (found >= 50 ? ' (أول ٥٠ نتيجة)' : '')) : 'لا توجد آية بهذه الكلمة.';
      });

      function fill(q) {
        clear(ul);
        var query = (q || '').trim();
        var list = mushaf.surahs.filter(function (su) {
          if (!query) return true;
          return su.name.indexOf(query) > -1 || String(su.n) === query || toAr(su.n) === query;
        });
        if (!list.length) {
          var li0 = el('li'); li0.appendChild(el('p', 'lead', 'لا توجد سورة بهذا الاسم.')); ul.appendChild(li0); return;
        }
        list.forEach(function (su) {
          var li = el('li');
          var b = el('button', 'section-item');
          b.type = 'button';
          b.appendChild(el('span', 'lbl', su.name));
          b.appendChild(el('span', 'hint', su.type + ' · ' + toAr(su.ayahs.length) + ' آية'));
          b.onclick = function () { quran.surah = su.n; quran.ayah = 1; drawReader(); announce('تم فتح ' + su.name); };
          li.appendChild(b);
          ul.appendChild(li);
        });
      }
      inp.addEventListener('input', function () { fill(inp.value); });
      fill('');
      window.setTimeout(function () { try { inp.focus(); } catch (e) {} }, 50);
    }

    function drawReader() {
      clear(holder);
      var su = mushaf.surahs[quran.surah - 1];
      if (quran.ayah < 1) quran.ayah = 1;
      if (quran.ayah > su.ayahs.length) quran.ayah = su.ayahs.length;

      var head = el('div', 'card');
      head.appendChild(el('h2', null, su.name));
      head.appendChild(el('p', 'ayah-meta', su.type + ' · ' + toAr(su.ayahs.length) + ' آية'));
      var row = el('div', 'row');
      var chg = el('button', 'small', 'تغيير السورة');
      chg.type = 'button';
      chg.onclick = drawPicker;
      row.appendChild(chg);
      var modeBtn = el('button', 'small', quran.mode === 'single' ? 'عرض السورة كاملة' : 'عرض آية واحدة');
      modeBtn.type = 'button';
      modeBtn.onclick = function () {
        quran.mode = (quran.mode === 'single') ? 'list' : 'single';
        drawReader();
        announce(quran.mode === 'single' ? 'عرض آية واحدة' : 'عرض السورة كاملة');
      };
      row.appendChild(modeBtn);
      head.appendChild(row);

      var wrow = el('div', 'row');
      var wbtn = el('button', 'small', 'تسجيل ورد اليوم');
      wbtn.type = 'button';
      var wstat = el('p', 'ayah-meta', wirdText());
      wstat.id = 'quran-wird';
      wbtn.onclick = function () {
        state.wird = { date: todayKey(), name: su.name };
        save();
        wstat.textContent = wirdText();
        announce('تم تسجيل ورد اليوم: ' + su.name);
      };
      wrow.appendChild(wbtn);
      head.appendChild(wrow);
      head.appendChild(wstat);

      holder.appendChild(head);

      if (quran.mode === 'list') {
        var listCard = el('div', 'card');
        var ol = el('ol', 'ayah-list');
        ol.setAttribute('aria-label', 'آيات ' + su.name);
        su.ayahs.forEach(function (txt, i) {
          var n = i + 1;
          var li = el('li');
          var b = el('button', 'ayah-row');
          b.type = 'button';
          var num = el('span', 'num', toAr(n));
          num.setAttribute('aria-hidden', 'true');
          b.appendChild(num);
          b.appendChild(document.createTextNode(txt));
          b.setAttribute('aria-label', 'آية ' + toAr(n) + ': ' + txt);
          b.onclick = function () { playAyah(quran.surah, n); };
          li.appendChild(b);
          ol.appendChild(li);
        });
        listCard.appendChild(ol);
        holder.appendChild(listCard);
        return;
      }

      var card = el('div', 'card');
      var pos = el('p', 'ayah-meta');
      pos.id = 'quran-pos';
      card.appendChild(pos);

      var bism = el('p', 'bismillah', 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ');
      card.appendChild(bism);

      var p = el('p', 'ayah-text');
      p.id = 'quran-ayah-text';
      p.setAttribute('aria-live', 'polite');
      card.appendChild(p);

      var nav = el('div', 'row');
      var prev = el('button', null, 'الآية السابقة');
      prev.type = 'button';
      prev.onclick = function () { quran.ayah = Math.max(1, quran.ayah - 1); update(); };
      nav.appendChild(prev);

      var playBtn = el('button', 'primary', 'استمع للآية');
      playBtn.type = 'button';
      playBtn.onclick = function () { playAyah(quran.surah, quran.ayah); };
      nav.appendChild(playBtn);

      var next = el('button', null, 'الآية التالية');
      next.type = 'button';
      next.onclick = function () { quran.ayah = Math.min(su.ayahs.length, quran.ayah + 1); update(); };
      nav.appendChild(next);
      card.appendChild(nav);

      var jumpRow = el('div', 'row');
      var jumpLbl = el('label', 'field', 'انتقل إلى رقم آية');
      jumpLbl.setAttribute('for', 'ayahJump');
      card.appendChild(jumpLbl);
      var jw = el('div', 'row');
      var jump = el('input');
      jump.type = 'number';
      jump.id = 'ayahJump';
      jump.min = '1';
      jump.max = String(su.ayahs.length);
      jump.value = String(quran.ayah);
      jump.setAttribute('aria-label', 'رقم الآية من ١ إلى ' + toAr(su.ayahs.length));
      jw.appendChild(jump);
      var goBtn = el('button', 'small', 'انتقال');
      goBtn.type = 'button';
      goBtn.onclick = function () {
        var v = parseInt(jump.value, 10);
        if (!v || v < 1 || v > su.ayahs.length) { warn('رقم الآية غير صحيح. السورة فيها ' + toAr(su.ayahs.length) + ' آية.'); return; }
        quran.ayah = v; update();
      };
      jw.appendChild(goBtn);
      card.appendChild(jw);

      var tafsirBtn = el('button', 'small', 'تفسير هذه الآية');
      tafsirBtn.type = 'button';
      tafsirBtn.onclick = function () { show('tafsir', { announce: 'التفسير الميسر' }); };
      card.appendChild(tafsirBtn);

      /* التحديث داخل نفس العناصر: لا يُفقد التركيز ولا يقفز قارئ الشاشة إلى أعلى الصفحة */
      function update() {
        pos.textContent = su.name + ' · الآية ' + toAr(quran.ayah) + ' من ' + toAr(su.ayahs.length);
        bism.style.display = (quran.ayah === 1 && su.n !== 1 && su.n !== 9) ? '' : 'none';
        p.textContent = su.ayahs[quran.ayah - 1];
        prev.disabled = quran.ayah <= 1;
        next.disabled = quran.ayah >= su.ayahs.length;
        if (jump) jump.value = String(quran.ayah);
      }
      update();

      holder.appendChild(card);
    }

    drawLoading();
    loadMushaf(function () {
      if (quran.surah) { drawReader(); } else { drawPicker(); }
    });
    return s;
  }

  /* ---------------- audio ---------------- */

  function stopAudio() {
    try { audioEl.pause(); } catch (e) {}
    player.kind = null;
    announce('تم الإيقاف');
  }

  function playAyah(surah, ayah) {
    if (!mushaf || !cum) { warn('نص المصحف لم يُحمَّل بعد.'); return; }
    var r = reciter();
    if (!r || !r.ayahUrl) { warn('لا يوجد قارئ محدد.'); return; }
    var url = r.ayahUrl.replace('{ayah}', globalAyah(surah, ayah));
    player.kind = 'ayah';
    player.surah = surah;
    player.ayah = ayah;
    audioEl.src = url;
    var su = mushaf.surahs[surah - 1];
    announce('جاري تشغيل ' + su.name + '، الآية ' + toAr(ayah));
    var pr = audioEl.play();
    if (pr && pr.catch) pr.catch(function () { warn('تعذر تشغيل الصوت. تأكد من اتصال الإنترنت.'); });
  }

  function playSurah(surah) {
    var r = reciter();
    if (!r || !r.surahUrl) { warn('لا يوجد قارئ محدد.'); return; }
    player.kind = 'surah';
    player.surah = surah;
    player.ayah = 1;
    audioEl.src = r.surahUrl.replace('{surah3}', pad3(surah));
    var su = (mushaf && mushaf.surahs[surah - 1]) ? mushaf.surahs[surah - 1].name : ('سورة ' + toAr(surah));
    announce('جاري تشغيل ' + su + ' بصوت ' + r.name);
    var pr = audioEl.play();
    if (pr && pr.catch) pr.catch(function () { warn('تعذر تشغيل السورة. تأكد من اتصال الإنترنت.'); });
  }

  audioEl.addEventListener('ended', function () {
    if (player.kind === 'ayah' && player.continuous && mushaf) {
      var su = mushaf.surahs[player.surah - 1];
      if (player.ayah < su.ayahs.length) {
        quran.surah = player.surah;
        quran.ayah = player.ayah + 1;
        var reader = document.getElementById('screen-quran');
        if (reader && !reader.hidden) { show('quran', { silent: true }); }
        playAyah(player.surah, player.ayah + 1);
      }
    }
  });
  audioEl.addEventListener('error', function () {
    if (player.kind) warn('تعذر تحميل ملف الصوت. تأكد من اتصال الإنترنت.');
  });

  /* ---------------- listen ---------------- */

  function renderListen() {
    var s = shell('listen', 'السماع والتلاوة', 'اختر القارئ والسورة. تشغيل سورة كاملة يحتاج إنترنت، وسماع آية واحدة أخف على البيانات.');

    var card = el('div', 'card');
    var lblR = el('label', 'field', 'القارئ');
    lblR.setAttribute('for', 'reciterSel');
    card.appendChild(lblR);
    var selR = el('select');
    selR.id = 'reciterSel';
    (config.reciters || []).forEach(function (r) {
      var o = el('option', null, r.name);
      o.value = r.id;
      if (r.id === state.settings.reciter) o.selected = true;
      selR.appendChild(o);
    });
    selR.onchange = function () { state.settings.reciter = selR.value; save(); announce('تم اختيار ' + reciter().name); };
    card.appendChild(selR);

    var lblS = el('label', 'field', 'السورة');
    lblS.setAttribute('for', 'listenSurah');
    card.appendChild(lblS);
    var selS = el('select');
    selS.id = 'listenSurah';
    card.appendChild(selS);

    var row = el('div', 'row');
    var play = el('button', 'primary', 'تشغيل السورة');
    play.type = 'button';
    play.onclick = function () { playSurah(parseInt(selS.value, 10)); };
    row.appendChild(play);
    var stop = el('button', null, 'إيقاف');
    stop.type = 'button';
    stop.onclick = stopAudio;
    row.appendChild(stop);
    card.appendChild(row);

    var row2 = el('div', 'row');
    var prevA = el('button', 'small', 'الآية السابقة');
    prevA.type = 'button';
    prevA.onclick = function () {
      var n = parseInt(selS.value, 10);
      var su = mushaf.surahs[n - 1];
      quran.surah = n;
      quran.ayah = Math.max(1, quran.ayah - 1);
      playAyah(n, quran.ayah);
    };
    row2.appendChild(prevA);
    var playA = el('button', 'small', 'استمع للآية');
    playA.type = 'button';
    playA.onclick = function () { playAyah(parseInt(selS.value, 10), quran.ayah); };
    row2.appendChild(playA);
    var nextA = el('button', 'small', 'الآية التالية');
    nextA.type = 'button';
    nextA.onclick = function () {
      var n = parseInt(selS.value, 10);
      var su = mushaf.surahs[n - 1];
      quran.surah = n;
      quran.ayah = Math.min(su.ayahs.length, quran.ayah + 1);
      playAyah(n, quran.ayah);
    };
    row2.appendChild(nextA);
    card.appendChild(row2);

    var cont = el('button', 'small', 'التشغيل المتتابع للآيات');
    cont.type = 'button';
    cont.setAttribute('aria-pressed', player.continuous ? 'true' : 'false');
    cont.onclick = function () {
      player.continuous = !player.continuous;
      cont.setAttribute('aria-pressed', player.continuous ? 'true' : 'false');
      announce(player.continuous ? 'التشغيل المتتابع مفعّل' : 'التشغيل المتتابع متوقف');
    };
    card.appendChild(cont);

    card.appendChild(el('p', 'src', 'التلاوات من mp3quran.net و islamic.network. سماع آية واحدة يستهلك بيانات أقل بكثير من السورة كاملة.'));
    s.appendChild(card);

    loadMushaf(function () {
      clear(selS);
      mushaf.surahs.forEach(function (su) {
        var o = el('option', null, su.name + ' (' + toAr(su.ayahs.length) + ' آية)');
        o.value = String(su.n);
        if (su.n === listen.surah) o.selected = true;
        selS.appendChild(o);
      });
      selS.onchange = function () { listen.surah = parseInt(selS.value, 10); quran.surah = listen.surah; quran.ayah = 1; };
    });
    return s;
  }

  /* ---------------- prayer ---------------- */

  function hijriToday() {
    try {
      return new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
    } catch (e) { return ''; }
  }

  function methodFor(name) {
    try {
      var m = window.adhan && window.adhan.CalculationMethod;
      if (m && typeof m[name] === 'function') return m[name]();
      if (m && typeof m.Egyptian === 'function') return m.Egyptian();
    } catch (e) {}
    return null;
  }

  function computeTimes(date) {
    var lat = state.settings.lat, lon = state.settings.lon;
    if (lat == null || lon == null) {
      var c = cityByKey(state.settings.city);
      if (!c) return null;
      lat = c.lat; lon = c.lon;
      if (state.settings.method == null) state.settings.method = c.method;
    }
    if (!window.adhan) return null;
    try {
      var coords = new window.adhan.Coordinates(lat, lon);
      var params = methodFor(state.settings.method || 'Egyptian');
      return new window.adhan.PrayerTimes(coords, date, params);
    } catch (e) { return null; }
  }

  function fmtTime(d) {
    if (!d) return '--:--';
    var h = d.getHours(), m = d.getMinutes();
    var suffix = h >= 12 ? 'م' : 'ص';
    h = h % 12; if (h === 0) h = 12;
    return toAr(String(h).padStart(2, '0')) + ':' + toAr(String(m).padStart(2, '0')) + ' ' + suffix;
  }

  function renderPrayer() {
    var s = shell('prayer', 'مواقيت الصلاة', '');
    var holder = el('div');
    s.appendChild(holder);

    function draw() {
      clear(holder);
      var c = cityByKey(state.settings.city);
      var usingGps = state.settings.lat != null && state.settings.lon != null;
      var label = usingGps ? (state.settings.cityLabel || (c ? c.label : 'موقعك')) : (c ? c.label : '');

      var card = el('div', 'card');
      card.appendChild(el('h2', null, 'مواقيت اليوم'));
      if (!label) {
        card.appendChild(el('p', 'lead', 'لم يتم تحديد موقعك بعد. استخدم موقعك من الجهاز، أو اختر مدينتك.'));
      } else {
        card.appendChild(el('p', 'lead', (usingGps ? 'حسب موقعك: ' : 'المدينة: ') + label + (c && c.country ? '، ' + c.country : '')));
      }

      var times = computeTimes(new Date());
      if (!times) {
        card.appendChild(el('p', 'note', 'تعذر حساب المواقيت على هذا الجهاز. اختر مدينتك من القائمة ثم أعد المحاولة.'));
        holder.appendChild(card);
      } else {
        var names = [
          ['الفجر', times.fajr], ['الشروق', times.sunrise], ['الظهر', times.dhuhr],
          ['العصر', times.asr], ['المغرب', times.maghrib], ['العشاء', times.isha]
        ];
        var now = new Date();
        var nextIdx = -1, nextDate = null, isTomorrow = false;
        for (var i = 0; i < names.length; i++) {
          if (names[i][1] && names[i][1] > now) { nextIdx = i; nextDate = names[i][1]; break; }
        }
        if (nextIdx === -1) {
          var tmr = computeTimes(new Date(Date.now() + 86400000));
          if (tmr) { nextIdx = 0; nextDate = tmr.fajr; isTomorrow = true; }
        }
        var ul = el('ul', 'times');
        ul.setAttribute('aria-label', 'مواقيت الصلاة اليوم');
        names.forEach(function (pair, idx) {
          var li = el('li');
          if (idx === nextIdx) {
            li.className = 'next';
            li.appendChild(el('span', 'sr-only', 'الصلاة القادمة' + (isTomorrow ? ' غدًا' : '') + '، '));
          }
          li.appendChild(el('span', 't-name', pair[0]));
          li.appendChild(el('span', 't-val', fmtTime(pair[1])));
          ul.appendChild(li);
        });
        card.appendChild(ul);

        if (nextDate) {
          var mins = Math.max(0, Math.round((nextDate - now) / 60000));
          var hh = Math.floor(mins / 60), mm = mins % 60;
          var txt = 'الصلاة القادمة: ' + names[nextIdx][0] + (isTomorrow ? ' غدًا' : '') + ' بعد ' + (hh ? toAr(hh) + ' ساعة و' : '') + toAr(mm) + ' دقيقة';
          card.appendChild(el('p', 'note', txt));
        }
        card.appendChild(el('p', 'src', 'طريقة الحساب: ' + (state.settings.method === 'UmmAlQura' ? 'تقويم أم القرى' : 'الهيئة المصرية العامة للمساحة') + ' · تُحسب على جهازك بدون إنترنت · ' + hijriToday()));
      }

      var row = el('div', 'row');
      var gps = el('button', 'primary', 'استخدام موقعي');
      gps.type = 'button';
      gps.onclick = useMyLocation;
      row.appendChild(gps);
      var again = el('button', null, 'إعادة الحساب');
      again.type = 'button';
      again.onclick = function () { draw(); announce('تمت إعادة حساب المواقيت'); };
      row.appendChild(again);
      card.appendChild(row);

      var lbl = el('label', 'field', 'أو اختر مدينتك');
      lbl.setAttribute('for', 'citySel');
      card.appendChild(lbl);
      var sel = el('select');
      sel.id = 'citySel';
      cities().forEach(function (ct) {
        var o = el('option', null, ct.label + ' — ' + ct.country);
        o.value = ct.key;
        if (ct.key === state.settings.city && state.settings.lat == null) o.selected = true;
        sel.appendChild(o);
      });
      sel.onchange = function () {
        var ct = cityByKey(sel.value);
        state.settings.city = ct.key;
        state.settings.lat = null;
        state.settings.lon = null;
        state.settings.cityLabel = null;
        state.settings.method = ct.method || 'Egyptian';
        save();
        draw();
        announce('تم اختيار ' + ct.label);
      };
      card.appendChild(sel);
      holder.appendChild(card);
    }

    function useMyLocation() {
      if (!navigator.geolocation) { warn('هذا الجهاز لا يدعم تحديد الموقع. اختر مدينتك من القائمة.'); return; }
      announce('جاري تحديد موقعك');
      navigator.geolocation.getCurrentPosition(function (pos) {
        var lat = pos.coords.latitude, lon = pos.coords.longitude;
        var best = null, bestD = 1e9;
        cities().forEach(function (ct) {
          var d = Math.pow(ct.lat - lat, 2) + Math.pow((ct.lon - lon) * 0.85, 2);
          if (d < bestD) { bestD = d; best = ct; }
        });
        state.settings.lat = lat;
        state.settings.lon = lon;
        if (best) {
          state.settings.city = best.key;
          state.settings.cityLabel = best.label;
          state.settings.method = best.method || 'Egyptian';
        }
        save();
        draw();
        announce('تم تحديد موقعك. المواقيت محسوبة لإحداثيات جهازك.');
      }, function () {
        warn('لم أستطع تحديد موقعك. اختر مدينتك من القائمة، أو اسمح بالوصول إلى الموقع من إعدادات التطبيق.');
      }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 600000 });
    }

    draw();
    return s;
  }

  /* ---------------- azkar ---------------- */

  function azkarDailyReset() {
    var today = todayKey();
    if (state.azkar.date !== today) {
      state.azkar = { date: today, counts: {} };
      save();
    }
  }

  function renderAzkar() {
    azkarDailyReset();
    var pack = packs.azkar || { chapters: [], categories: [], items: {} };
    var s = shell('azkar', 'الأذكار', 'اختر الباب، ثم اضغط «سبّح» بعد كل ذكر. العدّاد يُصفَّر تلقائيًا كل يوم.');
    var chapters = [];
    if (Array.isArray(pack.chapters) && pack.chapters.length) {
      chapters = pack.chapters.map(function (c, i) {
        return { id: 'ch' + (c.chapter_id || i), title: c.title, items: c.items || [] };
      });
    } else {
      (pack.categories || []).forEach(function (c) {
        chapters.push({ id: c.id, title: c.label, items: (pack.items && pack.items[c.id]) || [] });
      });
    }
    var active = { i: 0 };
    var holder = el('div');
    s.appendChild(holder);

    function draw() {
      clear(holder);
      if (!chapters.length) { holder.appendChild(el('p', 'lead', 'لا توجد أذكار في هذا القسم.')); return; }
      var lbl = el('label', 'field', 'الباب');
      lbl.setAttribute('for', 'azkar-chapter');
      holder.appendChild(lbl);
      var sel = el('select');
      sel.id = 'azkar-chapter';
      chapters.forEach(function (c, i) {
        var o = el('option', null, c.title + ' (' + toAr(c.items.length) + ')');
        o.value = String(i);
        if (i === active.i) o.selected = true;
        sel.appendChild(o);
      });
      sel.onchange = function () {
        active.i = parseInt(sel.value, 10) || 0;
        draw();
        announce('الباب: ' + chapters[active.i].title);
      };
      holder.appendChild(sel);

      var list = chapters[active.i].items;
      if (!list.length) { holder.appendChild(el('p', 'lead', 'لا توجد أذكار في هذا الباب.')); return; }
      list.forEach(function (z, idx) {
        var key = chapters[active.i].id + '-' + (z.id || idx);
        var max = parseInt(z.repeat || z.max || 1, 10) || 1;
        var title = z.title || (chapters[active.i].title + ' — الذكر ' + toAr(idx + 1));
        var card = el('div', 'item');
        card.appendChild(el('h3', null, title));
        card.appendChild(el('p', 'zikr-text', z.text));
        if (z.ref) card.appendChild(el('p', 'src', 'المصدر: ' + z.ref));
        var count = state.azkar.counts[key] || 0;
        var row = el('div', 'counter');
        var cnt = el('span', 'count', 'العدد: ' + toAr(count) + ' من ' + toAr(max));
        cnt.setAttribute('aria-live', 'polite');
        row.appendChild(cnt);
        var b = el('button', 'primary', 'سبّح');
        b.type = 'button';
        b.setAttribute('aria-label', 'سبّح: ' + title + '، العدد ' + toAr(count) + ' من ' + toAr(max));
        b.onclick = function () {
          var cur = state.azkar.counts[key] || 0;
          if (cur >= max) { announce('اكتمل عدد ' + title); return; }
          cur += 1;
          state.azkar.counts[key] = cur;
          save();
          cnt.textContent = 'العدد: ' + toAr(cur) + ' من ' + toAr(max);
          b.setAttribute('aria-label', 'سبّح: ' + title + '، العدد ' + toAr(cur) + ' من ' + toAr(max));
          if (cur >= max) announce('اكتمل عدد ' + title);
        };
        row.appendChild(b);
        card.appendChild(row);
        holder.appendChild(card);
      });
    }
    draw();
    return s;
  }

  /* ---------------- generic list sections ---------------- */

  function listScreen(id, title, lead, opts) {
    var s = shell(id, title, lead);
    var holder = el('div');
    s.appendChild(holder);
    var active = { filter: (opts.filters && opts.filters[0] ? opts.filters[0].id : 'all'), q: '' };

    function draw() {
      clear(holder);
      if (opts.filters && opts.filters.length) {
        var row = el('div', 'row');
        opts.filters.forEach(function (f) {
          var b = el('button', active.filter === f.id ? 'small primary' : 'small', f.label);
          b.type = 'button';
          b.setAttribute('aria-pressed', active.filter === f.id ? 'true' : 'false');
          b.onclick = function () { active.filter = f.id; draw(); announce(f.label); };
          row.appendChild(b);
        });
        holder.appendChild(row);
      }
      if (opts.searchable !== false) {
        var lbl = el('label', 'field', 'بحث');
        lbl.setAttribute('for', id + '-q');
        holder.appendChild(lbl);
        var inp = el('input');
        inp.type = 'search';
        inp.id = id + '-q';
        inp.placeholder = 'ابحث بالكلمة';
        inp.value = active.q;
        inp.addEventListener('input', function () { active.q = inp.value; renderItems(); });
        holder.appendChild(inp);
      }
      var box = el('div');
      holder.appendChild(box);
      renderItems();

      function renderItems() {
        clear(box);
        var items = opts.items().filter(function (it) {
          if (opts.matchFilter && !opts.matchFilter(it, active.filter)) return false;
          if (!active.q) return true;
          return (it.title + ' ' + it.text + ' ' + (it.tag || '')).indexOf(active.q) > -1;
        });
        if (!items.length) { box.appendChild(el('p', 'lead', 'لا توجد نتائج مطابقة.')); return; }
        items.forEach(function (it) {
          var card = el('div', 'item');
          var h = el('h3', null, it.title);
          card.appendChild(h);
          if (it.tag || it.source) {
            var tag = el('span', 'tag', it.tag || it.source);
            card.appendChild(tag);
          }
          card.appendChild(el('p', null, it.text));
          if (it.ref) card.appendChild(el('p', 'src', 'المصدر: ' + it.ref));
          if (it.note) card.appendChild(el('p', 'note', it.note));
          box.appendChild(card);
        });
      }
    }
    draw();
    return s;
  }

  function renderHadith() {
    var pack = packs.hadith || { books: [], items: [] };
    return listScreen('hadith', 'الأحاديث النبوية', 'من صحيح البخاري: كتب بدء الوحي والإيمان والعلم. كل حديث بترقيمه وكتابه، والنص كما في الأصل. والسند مذكور كاملًا داخل نص كل حديث ولم يُفصل عن المتن.', {
      filters: (pack.books || []).map(function (b) { return { id: b.id, label: b.label }; }),
      matchFilter: function (it, f) { return f === 'all' || it.book === f; },
      items: function () { return pack.items || []; }
    });
  }

  function renderQudsi() {
    var pack = packs.qudsi || { items: [] };
    return listScreen('qudsi', 'الأحاديث القدسية', 'أحاديث قدسية مع التخريج.', {
      filters: [],
      items: function () { return pack.items || []; }
    });
  }

  function renderAqeedah() {
    var pack = packs.aqeedah || { books: [], items: [] };
    return listScreen('aqeedah', 'العقيدة', 'متن العقيدة الطحاوية ولمعة الاعتقاد، بعناوين أبوابهما، وكل باب ومعه اسم كتابه.', {
      filters: (pack.books || []).map(function (b) { return { id: b.id, label: b.label }; }),
      matchFilter: function (it, f) { return f === 'all' || it.book === f; },
      items: function () { return pack.items || []; }
    });
  }

  function renderSeerah() {
    var pack = packs.seerah || { stages: [], items: [] };
    return listScreen('seerah', 'السيرة النبوية', 'مراحل السيرة النبوية لابن هشام.', {
      filters: (pack.stages || []).map(function (b) { return { id: b.id, label: b.label }; }),
      matchFilter: function (it, f) { return f === 'all' || it.stage === f; },
      items: function () { return pack.items || []; }
    });
  }

  function renderManasik() {
    var pack = packs.manasik || { categories: [], items: [] };
    return listScreen('manasik', 'مناسك الحج والعمرة', 'أبواب الحج من كتاب الأم للشافعي وصحيح مسلم، وكل باب ومعه كتابه وبابه.', {
      filters: (pack.categories || []).map(function (b) { return { id: b.id, label: b.label }; }),
      matchFilter: function (it, f) { return f === 'all' || it.cat === f; },
      items: function () { return pack.items || []; }
    });
  }

  function renderBidaya() {
    var pack = packs.bidaya || { axes: [], items: [] };
    return listScreen('bidaya', 'البداية والنهاية', 'فصول منتقاة من البداية والنهاية لابن كثير.', {
      filters: (pack.axes || []).map(function (b) { return { id: b.id, label: b.label }; }),
      matchFilter: function (it, f) { return f === 'all' || it.axis === f; },
      items: function () { return pack.items || []; }
    });
  }

  function renderFiqh() {
    var pack = packs.fiqh || { branches: [], items: {} };
    return listScreen('fiqh', 'الفقه', 'أبواب الفقه من كتاب الأم للشافعي.', {
      filters: (pack.branches || []).map(function (b) { return { id: b.id, label: b.label }; }),
      matchFilter: function () { return true; },
      items: function () {
        var branch = (pack.branches && pack.branches[0]) ? pack.branches[0].id : 'fiqh';
        var all = [];
        Object.keys(pack.items || {}).forEach(function (k) {
          (pack.items[k] || []).forEach(function (it) { all.push({ title: it.title, text: it.text, branch: k }); });
        });
        return all;
      }
    });
  }

  /* ---------------- tafsir ---------------- */

  function loadTafsir(cb) {
    if (tafsirData) { cb(); return; }
    var sc = document.createElement('script');
    sc.src = 'assets/tafsir.js';
    sc.onload = function () { tafsirData = window.__TAFSIR; cb(); };
    sc.onerror = function () { warn('تعذر تحميل ملف التفسير.'); };
    document.head.appendChild(sc);
  }

  function wirdText() {
    if (!state.wird || !state.wird.date) return 'لم يتم تسجيل ورد اليوم بعد.';
    if (state.wird.date === todayKey()) return 'ورد اليوم مسجّل: ' + state.wird.name;
    return 'آخر ورد مسجّل: ' + state.wird.name + ' بتاريخ ' + state.wird.date;
  }

  function renderTafsir() {
    var s = shell('tafsir', 'التفسير الميسر', 'تفسير كل آية من سورة تختارها، محفوظ داخل التطبيق ويعمل بدون إنترنت.');
    var holder = el('div');
    s.appendChild(holder);
    var view = { surah: 1, mode: 'muyassar' };

    function draw() {
      clear(holder);
      var card = el('div', 'card');
      var lbl = el('label', 'field', 'السورة');
      lbl.setAttribute('for', 'tafsirSurah');
      card.appendChild(lbl);
      var sl = el('select');
      sl.id = 'tafsirSurah';
      mushaf.surahs.forEach(function (su) {
        var o = el('option', null, su.name);
        o.value = String(su.n);
        if (su.n === view.surah) o.selected = true;
        sl.appendChild(o);
      });
      sl.onchange = function () { view.surah = parseInt(sl.value, 10); draw(); };
      card.appendChild(sl);
      holder.appendChild(card);

      var su = mushaf.surahs[view.surah - 1];
      var lines = (tafsirData && tafsirData.surahs[view.surah - 1]) || [];
      var list = el('ol', 'ayah-list');
      list.setAttribute('aria-label', 'تفسير ' + su.name);
      su.ayahs.forEach(function (txt, i) {
        var li = el('li');
        var card2 = el('div', 'item');
        card2.appendChild(el('h3', null, su.name + ' · الآية ' + toAr(i + 1)));
        card2.appendChild(el('p', 'ayah-text', txt));
        card2.appendChild(el('p', 'note', lines[i] || 'لا يوجد تفسير لهذه الآية في الملف.'));
        li.appendChild(card2);
        list.appendChild(li);
      });
      holder.appendChild(list);
    }

    loadMushaf(function () {
      loadTafsir(function () { draw(); });
    });
    return s;
  }

  /* ---------------- settings / about ---------------- */

  function renderSettings() {
    var s = shell('settings', 'الإعدادات', '');
    var card = el('div', 'card');

    card.appendChild(el('h2', null, 'حجم الخط'));
    var row = el('div', 'row');
    [['s', 'صغير'], ['m', 'متوسط'], ['l', 'كبير']].forEach(function (pair) {
      var b = el('button', state.settings.textSize === pair[0] ? 'primary' : '', pair[1]);
      b.type = 'button';
      b.setAttribute('aria-pressed', state.settings.textSize === pair[0] ? 'true' : 'false');
      b.onclick = function () {
        state.settings.textSize = pair[0]; save();
        document.documentElement.setAttribute('data-size', pair[0]);
        renderSettingsRefresh(s);
        announce('حجم الخط: ' + pair[1]);
      };
      row.appendChild(b);
    });
    card.appendChild(row);
    s.appendChild(card);

    var card2 = el('div', 'card');
    card2.appendChild(el('h2', null, 'النسخ الاحتياطي'));
    card2.appendChild(el('p', 'lead', 'احفظ العدّادات والإعدادات كنص، أو استعدها من نص قديم.'));
    var ta = el('textarea');
    ta.setAttribute('aria-label', 'بيانات النسخة الاحتياطية');
    ta.value = JSON.stringify(state);
    card2.appendChild(ta);
    var row2 = el('div', 'row');
    var copy = el('button', 'small', 'إعادة تجهيز النص');
    copy.type = 'button';
    copy.onclick = function () { ta.value = JSON.stringify(state); ta.select(); announce('تم تجهيز النص. يمكنك نسخه الآن.'); };
    row2.appendChild(copy);
    var restore = el('button', 'small', 'استعادة من النص');
    restore.type = 'button';
    restore.onclick = function () {
      try {
        var obj = JSON.parse(ta.value);
        if (!obj || typeof obj !== 'object') throw new Error('bad');
        localStorage.setItem('noor2_state', JSON.stringify(obj));
        announce('تمت الاستعادة. سيُعاد تشغيل التطبيق الآن.');
        window.setTimeout(function () { location.reload(); }, 600);
      } catch (e) { warn('النص غير صالح. الصق نسخة احتياطية كاملة.'); }
    };
    row2.appendChild(restore);
    card2.appendChild(row2);
    s.appendChild(card2);

    var card3 = el('div', 'card');
    card3.appendChild(el('h2', null, 'المصادر'));
    card3.appendChild(el('p', 'lead', 'المصحف والتفسير محفوظان داخل التطبيق، ومصادر بقية الأقسام مذكورة مع كل باب وفي صفحة عن التطبيق.'));
    var row3 = el('div', 'row');
    var about = el('button', 'small', 'عن التطبيق والمصادر');
    about.type = 'button';
    about.onclick = function () { show('about'); };
    row3.appendChild(about);
    card3.appendChild(row3);
    s.appendChild(card3);

    return s;
  }

  function renderSettingsRefresh(screen) {
    var size = state.settings.textSize;
    Array.prototype.forEach.call(screen.querySelectorAll('.row button'), function (b) {
      if (['صغير', 'متوسط', 'كبير'].indexOf(b.textContent) > -1) {
        b.className = (b.textContent === ({ s: 'صغير', m: 'متوسط', l: 'كبير' }[size])) ? 'primary' : '';
        b.setAttribute('aria-pressed', (b.textContent === ({ s: 'صغير', m: 'متوسط', l: 'كبير' }[size])) ? 'true' : 'false');
      }
    });
  }

  function renderAbout() {
    var s = shell('about', 'عن التطبيق', 'المكتبة الإسلامية نور القرآن، إعداد احمد حسن.');
    var card = el('div', 'card');
    card.appendChild(el('p', 'owner', 'صاحب التطبيق: احمد حسن'));
    card.appendChild(el('p', null, 'تطبيق يعمل مع قارئ الشاشة، ويعمل معظمه بدون إنترنت.'));
    card.appendChild(el('h2', null, 'مصادر المحتوى'));
    var ul = el('ul', 'plain');
    (config.sources || []).forEach(function (src) {
      var li = el('li', 'item');
      li.appendChild(el('h3', null, src.label));
      li.appendChild(el('p', null, src.value));
      ul.appendChild(li);
    });
    card.appendChild(ul);
    card.appendChild(el('p', 'src', 'نص المصحف والتفسير محفوظان داخل التطبيق. التلاوات تُبثّ من الشبكة، وتحتاج إنترنت.'));
    s.appendChild(card);
    return s;
  }

  /* ---------------- config ---------------- */

  function readJSON(key) {
    try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { return null; }
  }
  function writeJSON(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { warn('تعذر حفظ نسخة الإعدادات على الجهاز.'); }
  }
  function readCachedConfigAt() {
    var c = readJSON('noor2_config');
    if (!c || !c.at) return '';
    try { return new Intl.DateTimeFormat('ar-EG', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(c.at)); } catch (e) { return ''; }
  }

  function validConfig(j) {
    if (!j || typeof j !== 'object') return false;
    if (typeof j.schema !== 'number' || j.schema > 1) return false;
    if (!Array.isArray(j.sections) || !j.sections.length) return false;
    if (j.reciters && !Array.isArray(j.reciters)) return false;
    return true;
  }

  function applyConfig(j) {
    config = Object.assign({}, config, j);
    var hub = document.getElementById('screen-hub');
    if (hub) { mainEl.replaceChild(renderHub(), hub); }
    document.documentElement.setAttribute('data-size', state.settings.textSize || 'm');
    if (Array.isArray(j.contentIndex)) refreshPacks(j.contentIndex);
  }

  function refreshPacks(index) {
    var cached = readJSON('noor2_packs') || {};
    index.forEach(function (item) {
      if (!item || !item.url || typeof item.version !== 'number') return;
      var bundled = (window.__CONTENT && window.__CONTENT.packs) ? window.__CONTENT.packs[item.id] : null;
      if (bundled && typeof bundled.version === 'number' && bundled.version > item.version) return;
      var have = cached[item.id];
      if (have && have.version >= item.version) { packs[item.id] = have.json; return; }
      fetch(item.url, { cache: 'no-store' })
        .then(function (r) { if (!r.ok) throw new Error('http'); return r.json(); })
        .then(function (json) {
          cached[item.id] = { version: item.version, json: json };
          writeJSON('noor2_packs', cached);
          packs[item.id] = json;
        })
        .catch(function () { /* يبقى المحتوى المدمج */ });
    });
  }

  function refreshConfig(manual) {
    var cached = readJSON('noor2_config');
    var url = config.configUrl || '';
    if (!url) { if (manual) warn('لا يوجد عنوان لإعدادات المحتوى.'); return; }
    if (!navigator.onLine) { if (manual) warn('لا يوجد اتصال بالإنترنت. النسخة المحفوظة على الجهاز تعمل الآن.'); return; }

    var headers = {};
    if (cached && cached.etag) headers['If-None-Match'] = cached.etag;
    var bust = (url.indexOf('?') > -1 ? '&' : '?') + 't=' + Date.now();
    fetch(url + bust, { headers: headers, cache: 'no-store' })
      .then(function (r) {
        if (r.status === 304) return null;
        if (!r.ok) throw new Error('http ' + r.status);
        return r.json().then(function (j) { return { json: j, etag: r.headers.get('etag') }; });
      })
      .then(function (res) {
        if (!res) { if (manual) announce('الإعدادات محدّثة بالفعل'); return; }
        if (!validConfig(res.json)) { warn('ملف الإعدادات على الخادم غير صالح، وتم تجاهله.'); return; }
        writeJSON('noor2_config', { etag: res.etag, json: res.json, at: Date.now() });
        pendingConfig = res.json;
        if (manual) { applyConfig(res.json); pendingConfig = null; }
        else if (Array.isArray(res.json.contentIndex)) { refreshPacks(res.json.contentIndex); }
      })
      .catch(function () { if (manual) warn('تعذر الوصول إلى الخادم. النسخة المحفوظة تعمل.'); });
  }

  function boot() {
    document.documentElement.setAttribute('data-size', state.settings.textSize || 'm');

    var cached = readJSON('noor2_config');
    if (cached && cached.json && validConfig(cached.json)) {
      config = Object.assign({}, config, cached.json);
    }
    var cachedPacks = readJSON('noor2_packs') || {};
    Object.keys(cachedPacks).forEach(function (k) {
      if (cachedPacks[k] && cachedPacks[k].json) packs[k] = cachedPacks[k].json;
    });

    show('hub', { silent: true });
    window.setTimeout(function () { refreshConfig(false); }, 1200);
  }

  /* ---------------- wiring ---------------- */

  backBtn.addEventListener('click', function () { show('hub'); });
  settingsBtn.addEventListener('click', function () { show('settings'); });

  window.__androidBack = function () {
    if (current !== 'hub') { show('hub'); return true; }
    return false;
  };

  window.addEventListener('popstate', function (e) {
    var id = (e.state && e.state.s) ? e.state.s : 'hub';
    if (id !== current) show(id, { silent: true });
  });

  window.addEventListener('online', function () { announce('عاد الاتصال بالإنترنت'); });
  window.addEventListener('offline', function () { announce('انقطع الاتصال. التطبيق يعمل من النسخة المحفوظة.'); });

  boot();
})();
