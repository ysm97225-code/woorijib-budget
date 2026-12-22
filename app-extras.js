/**
 * 설치형 앱에만 붙는 것들 — 예시 안내 띠와 백업(내보내기·불러오기).
 *
 * src/ 의 화면 코드는 한 줄도 건드리지 않습니다. 여기서 기존 함수를 감싸
 * 필요한 것만 덧붙입니다. 구글 시트 버전에서는 S.localMode 가 없으므로
 * 아무것도 나타나지 않습니다.
 */
(function () {
  var BANNER_ID = 'sampleBanner';
  var CARD_ID = 'backupCard';

  function el(html) {
    var d = document.createElement('div');
    d.innerHTML = html.trim();
    return d.firstChild;
  }

  // ── 예시 안내 띠 ────────────────────────────────────────
  // 처음 열면 둘러볼 수 있게 예시가 채워져 있습니다. 그게 남의 돈 이야기인 줄
  // 모르고 쓰기 시작하면 곤란하니, 지울 수 있는 버튼과 함께 분명히 알려 줍니다.
  function syncBanner() {
    var cur = document.getElementById(BANNER_ID);
    if (!window.S || !S.localMode || !S.sample) {
      if (cur) cur.remove();
      return;
    }
    if (cur) return;

    var main = document.querySelector('.main');
    if (!main) return;
    var banner = el(
      '<div id="' + BANNER_ID + '" class="sample-banner">' +
        '<span><b>예시로 채워 둔 화면이에요.</b> 숫자는 모두 가짜입니다.</span>' +
        '<button type="button" class="btn primary" id="sampleClear">내 가계부 시작하기</button>' +
      '</div>');
    main.insertBefore(banner, main.firstChild);

    banner.querySelector('#sampleClear').addEventListener('click', function () {
      if (!confirm('예시를 모두 지우고 빈 가계부로 시작할까요?\n되돌릴 수 없어요.')) return;
      setBusy(true);
      call('clearAll').then(function (d) {
        Object.assign(S, d);
        S.trendCache = {};
        setBusy(false);
        renderAll();
        toast('빈 가계부로 시작합니다');
      }).catch(fail);
    });
  }

  // ── 백업 ────────────────────────────────────────────────
  // 기록이 이 기기 안에만 있으므로, 내보내기가 유일한 보험입니다.
  function injectBackupCard() {
    if (!window.S || !S.localMode) return;
    var page = document.getElementById('page-settings');
    if (!page) return;

    // 설치형 앱에는 구글 시트가 없습니다. 시트를 전제로 한 카드 둘은 치웁니다.
    //   · '원본 데이터' — 열 시트가 없음
    //   · '설치형 앱으로 옮기기' — 여기가 바로 그 앱임 (아래 '백업'이 같은 일을 합니다)
    ['openSheetLink', 'exportAppBtn'].forEach(function (id) {
      var node = document.getElementById(id);
      var card = node && node.closest('.card');
      if (card) card.remove();
    });

    if (document.getElementById(CARD_ID)) return;

    var card = el(
      '<div class="card" id="' + CARD_ID + '">' +
        '<div class="card-head"><h2>백업</h2></div>' +
        '<div class="card-note" style="margin-bottom:12px">' +
          '기록은 <b>이 기기의 브라우저 안에만</b> 있습니다. 브라우저 기록을 지우거나 ' +
          '기기를 바꾸면 사라질 수 있어요. 가끔 내려받아 두세요.' +
        '</div>' +
        '<div class="btn-row" style="margin-top:0">' +
          '<button class="btn secondary" id="bkExport">백업 내려받기</button>' +
          '<button class="btn secondary" id="bkImport">백업 불러오기</button>' +
        '</div>' +
        '<input type="file" id="bkFile" accept="application/json,.json" style="display:none">' +
      '</div>');
    page.appendChild(card);

    card.querySelector('#bkExport').addEventListener('click', function () {
      call('exportData').then(function (d) {
        var name = '우리집자산관리-백업-' + (S.today || '') + '.json';
        var blob = new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url; a.download = name;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
        toast('백업을 내려받았어요');
      }).catch(fail);
    });

    var file = card.querySelector('#bkFile');
    card.querySelector('#bkImport').addEventListener('click', function () { file.click(); });
    file.addEventListener('change', function () {
      var f = this.files && this.files[0];
      this.value = '';
      if (!f) return;
      if (!confirm('지금 기록을 백업 파일 내용으로 바꿉니다.\n계속할까요?')) return;

      var reader = new FileReader();
      reader.onload = function () {
        setBusy(true);
        call('importData', String(reader.result)).then(function (d) {
          Object.assign(S, d);
          S.trendCache = {};
          setBusy(false);
          renderAll();
          toast('백업을 불러왔어요');
        }).catch(fail);
      };
      reader.onerror = function () { toast('파일을 읽지 못했어요', true); };
      reader.readAsText(f);
    });
  }

  // 화면을 다시 그릴 때마다 두 가지를 챙깁니다
  function wrap(name, after) {
    var orig = window[name];
    if (typeof orig !== 'function') return;
    window[name] = function () {
      var r = orig.apply(this, arguments);
      try { after(); } catch (e) { /* 덧붙이기 실패가 본 화면을 막지 않게 */ }
      return r;
    };
  }

  /* 사진으로 입력은 구글 드라이브가 글자를 읽어 주는 기능이라
     이 앱(서버 없음)에서는 쓸 수 없습니다. 버튼을 두면 눌러도 오류만 나므로 치웁니다. */
  function hidePhotoButton() {
    var b = document.getElementById('photoBtn');
    if (b) b.remove();
  }

  wrap('renderAll', function () { syncBanner(); injectBackupCard(); hidePhotoButton(); });
  wrap('renderLedger', hidePhotoButton);
  wrap('renderSettings', injectBackupCard);
  wrap('goTo', syncBanner);
})();
