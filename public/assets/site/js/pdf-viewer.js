/* 研修PDFの閲覧画面（/lark-training/ と業種別ページ）
 * 「PDFを見る」は <a href="PDF" data-pdf-view="キー"> で書く。JS が動かない端末ではPDFがそのまま開く。
 * 閲覧画面ではPDFを書き出したページ画像（assets/pdf/preview/）を1枚ずつ読み込む。
 * PDFを差し替えたら scripts/pdf-previews.swift で画像を作り直し、下の pages と各ページの「全◯ページ・◯MB」を合わせる。 */
(() => {
  const DOCS = {
    standard: {
      title: 'Lark DX研修 通常コース 実践カリキュラム',
      pdf: '/assets/pdf/sfl-lark-standard-15h.pdf?v=20261219-2',
      file: 'SFL_LarkDX研修_通常コース_実践カリキュラム_20261219.pdf',
      width: 1400, height: 989,
      pages: [
        '/assets/pdf/preview/standard-p01.jpg', '/assets/pdf/preview/standard-p02.jpg',
        '/assets/pdf/preview/standard-p03.jpg', '/assets/pdf/preview/standard-p04.jpg',
        '/assets/pdf/preview/standard-p05.jpg', '/assets/pdf/preview/standard-p06.jpg',
        '/assets/pdf/preview/standard-p07.jpg', '/assets/pdf/preview/standard-p08.jpg',
        '/assets/pdf/preview/standard-p09.jpg', '/assets/pdf/preview/standard-p10.jpg'
      ]
    },
    'home-nursing': {
      title: '訪問看護事業所向け Lark DX研修 カリキュラム',
      pdf: '/assets/pdf/sfl-lark-home-nursing-15h.pdf?v=20261219-2',
      file: 'SFL_訪問看護事業所向けLarkDX研修_カリキュラム_20261219.pdf',
      width: 1400, height: 787,
      pages: [
        '/assets/pdf/preview/home-nursing-p01.jpg', '/assets/pdf/preview/home-nursing-p02.jpg',
        '/assets/pdf/preview/home-nursing-p03.jpg', '/assets/pdf/preview/home-nursing-p04.jpg',
        '/assets/pdf/preview/home-nursing-p05.jpg', '/assets/pdf/preview/home-nursing-p06.jpg',
        '/assets/pdf/preview/home-nursing-p07.jpg', '/assets/pdf/preview/home-nursing-p08.jpg',
        '/assets/pdf/preview/home-nursing-p09.jpg', '/assets/pdf/preview/home-nursing-p10.jpg',
        '/assets/pdf/preview/home-nursing-p11.jpg', '/assets/pdf/preview/home-nursing-p12.jpg'
      ]
    },
    beauty: {
      title: '美容サロン向け Lark DX研修 カリキュラム',
      pdf: '/assets/pdf/sfl-lark-beauty-15h.pdf?v=20261219-2',
      file: 'SFL_美容サロン向けLarkDX研修_カリキュラム_20261219.pdf',
      width: 1400, height: 787,
      pages: [
        '/assets/pdf/preview/beauty-p01.jpg', '/assets/pdf/preview/beauty-p02.jpg',
        '/assets/pdf/preview/beauty-p03.jpg', '/assets/pdf/preview/beauty-p04.jpg',
        '/assets/pdf/preview/beauty-p05.jpg', '/assets/pdf/preview/beauty-p06.jpg',
        '/assets/pdf/preview/beauty-p07.jpg', '/assets/pdf/preview/beauty-p08.jpg',
        '/assets/pdf/preview/beauty-p09.jpg', '/assets/pdf/preview/beauty-p10.jpg',
        '/assets/pdf/preview/beauty-p11.jpg', '/assets/pdf/preview/beauty-p12.jpg'
      ]
    },
    manufacturing: {
      title: '製造業向け Lark DX研修 実践カリキュラム',
      pdf: '/assets/pdf/sfl-lark-manufacturing-15h.pdf?v=20261219-2',
      file: 'SFL_製造業向けLarkDX研修_実践カリキュラム_20261219.pdf',
      width: 1400, height: 989,
      pages: [
        '/assets/pdf/preview/manufacturing-p01.jpg', '/assets/pdf/preview/manufacturing-p02.jpg',
        '/assets/pdf/preview/manufacturing-p03.jpg', '/assets/pdf/preview/manufacturing-p04.jpg',
        '/assets/pdf/preview/manufacturing-p05.jpg', '/assets/pdf/preview/manufacturing-p06.jpg',
        '/assets/pdf/preview/manufacturing-p07.jpg', '/assets/pdf/preview/manufacturing-p08.jpg',
        '/assets/pdf/preview/manufacturing-p09.jpg', '/assets/pdf/preview/manufacturing-p10.jpg'
      ]
    }
  };
  const ZOOMS = [100, 150, 200];

  if (typeof HTMLDialogElement !== 'function') return; // 古いブラウザはPDFをそのまま開く

  let dialog, img, counter, titleEl, saveLink, prevBtn, nextBtn, zoomInBtn, zoomOutBtn, body, status;
  let doc = null, page = 0, zoom = 0, opener = null;

  function build() {
    dialog = document.createElement('dialog');
    dialog.className = 'pdf-viewer';
    dialog.setAttribute('aria-labelledby', 'pdf-viewer-title');
    dialog.innerHTML = `
      <div class="pdf-viewer-head">
        <p class="pdf-viewer-title" id="pdf-viewer-title"></p>
        <button type="button" class="pdf-viewer-close" data-act="close"><span aria-hidden="true">×</span><span class="pdf-viewer-close-label">閉じる</span></button>
      </div>
      <div class="pdf-viewer-body" tabindex="0">
        <img alt="" decoding="async">
      </div>
      <div class="pdf-viewer-bar">
        <div class="pdf-viewer-group">
          <button type="button" class="pdf-viewer-btn" data-act="prev"><span aria-hidden="true">←</span> 前へ</button>
          <span class="pdf-viewer-count" aria-live="polite"></span>
          <button type="button" class="pdf-viewer-btn" data-act="next">次へ <span aria-hidden="true">→</span></button>
        </div>
        <div class="pdf-viewer-group">
          <button type="button" class="pdf-viewer-btn" data-act="zoom-out" aria-label="縮小">−</button>
          <span class="pdf-viewer-zoom"></span>
          <button type="button" class="pdf-viewer-btn" data-act="zoom-in" aria-label="拡大">＋</button>
        </div>
        <a class="pdf-viewer-btn pdf-viewer-save" download>PDFをダウンロード</a>
      </div>
      <p class="visually-hidden" aria-live="polite"></p>`;
    document.body.appendChild(dialog);
    img = dialog.querySelector('img');
    counter = dialog.querySelector('.pdf-viewer-count');
    titleEl = dialog.querySelector('.pdf-viewer-title');
    saveLink = dialog.querySelector('.pdf-viewer-save');
    prevBtn = dialog.querySelector('[data-act="prev"]');
    nextBtn = dialog.querySelector('[data-act="next"]');
    zoomInBtn = dialog.querySelector('[data-act="zoom-in"]');
    zoomOutBtn = dialog.querySelector('[data-act="zoom-out"]');
    body = dialog.querySelector('.pdf-viewer-body');
    status = dialog.querySelector('p.visually-hidden');

    dialog.addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'close' || e.target === dialog) dialog.close();
      else if (act === 'prev') show(page - 1);
      else if (act === 'next') show(page + 1);
      else if (act === 'zoom-in') setZoom(zoom + 1);
      else if (act === 'zoom-out') setZoom(zoom - 1);
    });
    dialog.addEventListener('keydown', (e) => {
      if (e.target.closest('button, a')) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); show(page + 1); }
      if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); show(page - 1); }
    });
    dialog.addEventListener('close', () => {
      document.documentElement.classList.remove('pdf-viewer-open');
      if (opener) opener.focus();
    });
  }

  function show(index) {
    if (!doc || index < 0 || index >= doc.pages.length) return;
    page = index;
    img.src = doc.pages[page];
    img.alt = `${doc.title}　${page + 1}ページ目`;
    counter.textContent = `${page + 1} / ${doc.pages.length}`;
    status.textContent = `${doc.pages.length}ページ中${page + 1}ページ目`;
    prevBtn.disabled = page === 0;
    nextBtn.disabled = page === doc.pages.length - 1;
    body.scrollTo(0, 0);
    if (doc.pages[page + 1]) new Image().src = doc.pages[page + 1];
  }

  function setZoom(level) {
    zoom = Math.max(0, Math.min(ZOOMS.length - 1, level));
    body.style.setProperty('--pdf-zoom', `${ZOOMS[zoom]}%`);
    body.classList.toggle('is-zoomed', zoom > 0);
    dialog.querySelector('.pdf-viewer-zoom').textContent = `${ZOOMS[zoom]}%`;
    zoomOutBtn.disabled = zoom === 0;
    zoomInBtn.disabled = zoom === ZOOMS.length - 1;
  }

  function open(key, trigger) {
    doc = DOCS[key];
    if (!doc) return false;
    if (!dialog) build();
    opener = trigger;
    titleEl.textContent = doc.title;
    saveLink.href = doc.pdf;
    saveLink.setAttribute('download', doc.file);
    saveLink.setAttribute('aria-label', `${doc.title}のPDFをダウンロード`);
    img.width = doc.width;
    img.height = doc.height;
    setZoom(0);
    show(0);
    document.documentElement.classList.add('pdf-viewer-open');
    dialog.showModal();
    body.focus();
    return true;
  }

  document.addEventListener('click', (e) => {
    const trigger = e.target.closest('[data-pdf-view]');
    if (!trigger || e.metaKey || e.ctrlKey || e.shiftKey) return;
    if (open(trigger.dataset.pdfView, trigger)) e.preventDefault();
  });
})();
