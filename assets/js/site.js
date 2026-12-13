(() => {
  'use strict';

  /**
   * CONFIGURAÇÃO CENTRAL DA OFERTA
   * Cole aqui os links de checkout (Hotmart / Kiwify / Wiapy) e o Meta Pixel ID quando estiverem prontos.
   */
  const OFFER_CONFIG = {
    currency: 'BRL',
    metaPixelId: '', // Ex: '123456789012345' (deixe vazio até configurar o Pixel de Odontopediatria)
    basic: {
      name: 'Edição Essencial — Atlas Visual de Odontopediatria Clínica Vol. 1',
      price: 37.9,
      checkoutUrl: '#checkout-essencial' // Substitua pelo link real de checkout
    },
    upgrade: {
      name: 'Coleção Completa (oferta no pop-up) — Atlas Vol. 1 + 3 Guias Práticos',
      price: 47.9,
      checkoutUrl: '#checkout-upgrade' // Substitua pelo link real de checkout
    },
    complete: {
      name: 'Coleção Completa — Atlas Vol. 1 + 3 Guias Práticos (270 páginas)',
      price: 57.9,
      checkoutUrl: '#checkout-completo' // Substitua pelo link real de checkout
    }
  };

  const $ = id => document.getElementById(id);
  const sampleDataEl = $('sample-data');
  if (!sampleDataEl) return;

  const allSamples = JSON.parse(sampleDataEl.textContent);
  // Primeiras 16 amostras pertencem ao Atlas Principal (8 aberturas de 2 pranchas)
  const atlasSpreads = allSamples.filter(s => s.group === 'atlas');
  const guideSamples = allSamples.filter(s => s.group === 'guias');
  const narrow = matchMedia('(max-width:640px)');
  const step = () => (narrow.matches ? 1 : 2);
  const imageCache = new Map();

  function formatBRL(val) {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: OFFER_CONFIG.currency }).format(val);
  }

  function loadedImage(path) {
    const url = new URL(path, document.baseURI);
    if (!imageCache.has(url.href)) {
      const promise = new Promise((resolve, reject) => {
        const im = new Image();
        im.onload = async () => {
          try {
            await im.decode();
            if (!im.naturalWidth) throw new Error('Empty image');
            resolve(url.href);
          } catch (err) {
            reject(err);
          }
        };
        im.onerror = () => reject(new Error('Image unavailable'));
        im.src = url.href;
      });
      imageCache.set(url.href, promise);
      promise.catch(() => imageCache.delete(url.href));
    }
    return imageCache.get(url.href);
  }

  async function pageImage(sample) {
    try {
      return await loadedImage(sample.src);
    } catch {
      return loadedImage(sample.thumb);
    }
  }

  /* ========================================================================
     LIVRO INTERATIVO DE PRANCHAS REAIS DO ATLAS VOL. 1
     ======================================================================== */
  let bookIndex = 0;
  let bookOpened = false;
  let bookBusy = false;
  let bookRequest = 0;

  function updateBookButtons() {
    const prevBtn = $('book-prev');
    const nextBtn = $('book-next');
    if (prevBtn) prevBtn.disabled = !bookOpened || bookBusy || bookIndex === 0;
    if (nextBtn) nextBtn.disabled = !bookOpened || bookBusy || bookIndex + step() >= atlasSpreads.length;
  }

  async function renderBook(nextIndex = bookIndex) {
    const request = ++bookRequest;
    nextIndex = Math.max(0, Math.min(atlasSpreads.length - step(), nextIndex));
    if (step() === 2 && nextIndex % 2 !== 0) nextIndex = Math.max(0, nextIndex - 1);
    bookBusy = true;
    updateBookButtons();

    const bookLabel = $('book-label');
    if (bookLabel) bookLabel.textContent = 'Carregando páginas reais…';

    try {
      const chosen = atlasSpreads.slice(nextIndex, nextIndex + step());
      const urls = await Promise.all(chosen.map(pageImage));
      if (request !== bookRequest || !bookOpened) return;

      chosen.forEach((s, i) => {
        const btn = $(i === 0 ? 'book-left' : 'book-right');
        if (!btn) return;
        const im = btn.querySelector('img');
        if (im) {
          im.src = urls[i];
          im.alt = s.title;
        }
        btn.hidden = false;
        btn.setAttribute('aria-label', 'Ampliar: ' + s.title);
        btn.onclick = () => openSample(s.id);
      });

      const bookRight = $('book-right');
      if (bookRight) bookRight.hidden = step() === 1;

      const bookOpen = $('book-open');
      if (bookOpen) bookOpen.hidden = true;

      const bookSpread = $('book-spread');
      if (bookSpread) bookSpread.hidden = false;

      const bookClose = $('book-close');
      if (bookClose) bookClose.hidden = false;

      bookIndex = nextIndex;
      const bookCount = $('book-count');
      if (bookCount) {
        bookCount.textContent =
          (bookIndex + 1) + (step() === 2 ? '–' + (bookIndex + 2) : '') + ' / ' + atlasSpreads.length;
      }
      if (bookLabel) {
        bookLabel.textContent = atlasSpreads[bookIndex].book + ' · Prancha ' + atlasSpreads[bookIndex].page;
      }

      atlasSpreads.slice(bookIndex + step(), bookIndex + step() * 2).forEach(s => pageImage(s).catch(() => {}));
    } catch {
      if (bookLabel) bookLabel.textContent = 'Não foi possível carregar. Tente novamente.';
    } finally {
      if (request === bookRequest) {
        bookBusy = false;
        updateBookButtons();
      }
    }
  }

  const bookOpenBtn = $('book-open');
  if (bookOpenBtn) {
    bookOpenBtn.onclick = async () => {
      bookOpened = true;
      await renderBook(0);
      const nextBtn = $('book-next');
      if (nextBtn && !nextBtn.disabled) nextBtn.focus({ preventScroll: true });
    };
  }

  const bookCloseBtn = $('book-close');
  if (bookCloseBtn) {
    bookCloseBtn.onclick = () => {
      bookRequest++;
      bookOpened = false;
      bookBusy = false;
      if ($('book-open')) $('book-open').hidden = false;
      if ($('book-spread')) $('book-spread').hidden = true;
      bookCloseBtn.hidden = true;
      if ($('book-count')) $('book-count').textContent = 'ATLAS VOL. 1';
      if ($('book-label')) $('book-label').textContent = 'TOQUE PARA FOLHEAR';
      updateBookButtons();
      if ($('book-open')) $('book-open').focus({ preventScroll: true });
    };
  }

  function turn(dir) {
    if (bookOpened && !bookBusy) renderBook(bookIndex + dir * step());
  }

  if ($('book-prev')) $('book-prev').onclick = () => turn(-1);
  if ($('book-next')) $('book-next').onclick = () => turn(1);

  const bookStage = $('book-stage');
  if (bookStage) {
    bookStage.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        turn(e.key === 'ArrowRight' ? 1 : -1);
      }
    });
    let startX = 0;
    bookStage.addEventListener('touchstart', e => { startX = e.changedTouches[0].screenX; }, { passive: true });
    bookStage.addEventListener('touchend', e => {
      const dx = e.changedTouches[0].screenX - startX;
      if (Math.abs(dx) > 60) turn(dx < 0 ? 1 : -1);
    }, { passive: true });
  }

  narrow.addEventListener('change', () => {
    if (bookOpened) renderBook(bookIndex);
  });

  /* ========================================================================
     MODAL DE AMPLIAÇÃO DE AMOSTRAS (PDF ALTA RESOLUÇÃO)
     ======================================================================== */
  const modal = $('sample-dialog');
  let modalSamples = allSamples;
  let modalIndex = 0;
  let modalBusy = false;
  let modalRequest = 0;

  async function renderSample(index) {
    const request = ++modalRequest;
    modalBusy = true;
    const sPrev = $('sample-prev');
    const sNext = $('sample-next');
    if (sPrev) sPrev.disabled = true;
    if (sNext) sNext.disabled = true;

    try {
      const sample = modalSamples[index];
      const url = await pageImage(sample);
      if (request !== modalRequest) return;

      const sampleFull = $('sample-full');
      if (sampleFull) {
        sampleFull.src = url;
        await sampleFull.decode();
        if (request !== modalRequest) return;
        sampleFull.alt = sample.title;
        sampleFull.classList.remove('zoomed');
        sampleFull.title = 'Toque para ampliar';
      }

      if ($('sample-title')) $('sample-title').textContent = sample.title;
      if ($('sample-origin')) {
        const unit = sample.group === 'atlas' ? 'Prancha ' : 'Página ';
        $('sample-origin').textContent = sample.book + ' · ' + unit + sample.page;
      }
      if ($('sample-scroll')) {
        $('sample-scroll').scrollTop = 0;
        $('sample-scroll').scrollLeft = 0;
      }

      modalIndex = index;
      if ($('sample-count')) $('sample-count').textContent = (index + 1) + ' / ' + modalSamples.length;

      if (modal && !modal.open) {
        modal.showModal();
        document.body.classList.add('modal-open');
      }

      if (modalSamples[index + 1]) pageImage(modalSamples[index + 1]).catch(() => {});
    } catch {
      if ($('sample-count')) $('sample-count').textContent = 'Erro ao carregar página.';
    } finally {
      if (request === modalRequest) {
        modalBusy = false;
        if (sPrev) sPrev.disabled = modalIndex === 0;
        if (sNext) sNext.disabled = modalIndex === modalSamples.length - 1;
      }
    }
  }

  function openSample(id) {
    const item = allSamples.find(s => s.id === id);
    if (!item) return;
    if (item.group === 'atlas') {
      modalSamples = atlasSpreads;
      renderSample(atlasSpreads.findIndex(s => s.id === id));
    } else if (item.group === 'guias') {
      modalSamples = guideSamples;
      renderSample(guideSamples.findIndex(s => s.id === id));
    } else {
      modalSamples = allSamples;
      renderSample(allSamples.findIndex(s => s.id === id));
    }
  }

  if ($('sample-close') && modal) $('sample-close').onclick = () => modal.close();
  if ($('sample-prev')) {
    $('sample-prev').onclick = () => {
      if (!modalBusy && modalIndex > 0) renderSample(modalIndex - 1);
    };
  }
  if ($('sample-next')) {
    $('sample-next').onclick = () => {
      if (!modalBusy && modalIndex < modalSamples.length - 1) renderSample(modalIndex + 1);
    };
  }
  if ($('sample-full')) {
    $('sample-full').onclick = () => {
      const zoomed = $('sample-full').classList.toggle('zoomed');
      $('sample-full').title = zoomed ? 'Toque para ajustar' : 'Toque para ampliar';
    };
  }

  document.querySelectorAll('[data-sample]').forEach(el => {
    el.addEventListener('click', () => openSample(el.dataset.sample));
  });

  if (modal) {
    modal.addEventListener('keydown', e => {
      if (e.key === 'ArrowLeft' && $('sample-prev')) $('sample-prev').click();
      if (e.key === 'ArrowRight' && $('sample-next')) $('sample-next').click();
    });
  }

  /* ========================================================================
     CARROSSEL PAUSA / RETOMAR
     ======================================================================== */
  document.querySelectorAll('[data-carousel-pause]').forEach(btn => {
    const gallery = btn.closest('.ctbmf_gallery');
    if (!gallery) return;
    const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches;
    gallery.dataset.paused = String(reduced);

    function syncLabel() {
      const paused = gallery.dataset.paused === 'true';
      btn.setAttribute('aria-pressed', String(paused));
      btn.textContent = paused ? 'Retomar carrossel ▶' : 'Pausar carrossel Ⅱ';
    }
    syncLabel();
    btn.onclick = () => {
      gallery.dataset.paused = String(gallery.dataset.paused !== 'true');
      syncLabel();
      btn.blur();
    };
  });

  /* ========================================================================
     CHECKOUT, PIXEL & MODAL DE UPGRADE (ESSENCIAL -> COLEÇÃO COMPLETA)
     ======================================================================== */
  function trackPixel(eventName, planKey) {
    if (!OFFER_CONFIG.metaPixelId || !window.fbq) return;
    try {
      const plan = OFFER_CONFIG[planKey];
      window.fbq('trackSingle', OFFER_CONFIG.metaPixelId, eventName, plan ? {
        currency: OFFER_CONFIG.currency,
        value: plan.price,
        content_name: plan.name,
        content_ids: [`odontopediatria-atlas-${planKey}`],
        content_type: 'product',
        num_items: 1
      } : undefined);
    } catch {}
  }

  function isExternalCheckout(url) {
    return typeof url === 'string' && /^https?:\/\//i.test(url);
  }

  function handleCheckoutClick(e, planKey, dialogToClose) {
    const url = OFFER_CONFIG[planKey]?.checkoutUrl;
    trackPixel('InitiateCheckout', planKey);
    if (!isExternalCheckout(url)) {
      e.preventDefault();
      if (dialogToClose) dialogToClose.close();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    if (dialogToClose) dialogToClose.close();
    const base = url.split('#')[0];
    const search = window.location.search;
    let dest = base;
    if (search) dest += (base.includes('?') ? '&' : '?') + search.slice(1);
    setTimeout(() => { window.location.href = dest; }, 150);
  }

  // Sincroniza links e valores de preço a partir de OFFER_CONFIG
  const priceBasicEl = $('price-basic');
  const priceCompleteEl = $('price-complete');
  const upgradeDiffEl = $('upgrade-diff');
  const upgradeTotalEl = $('upgrade-total');
  const upgradeAcceptBtn = $('upgrade-accept');
  const upgradeDeclineBtn = $('upgrade-decline');
  const completeCta = $('cta-complete');
  const basicCta = $('cta-basic');

  if (priceBasicEl) priceBasicEl.innerHTML = `<small>R$</small>${OFFER_CONFIG.basic.price.toFixed(2).replace('.', ',')}`;
  if (priceCompleteEl) priceCompleteEl.innerHTML = `<small>R$</small>${OFFER_CONFIG.complete.price.toFixed(2).replace('.', ',')}`;
  if (upgradeDiffEl) upgradeDiffEl.textContent = formatBRL(OFFER_CONFIG.upgrade.price - OFFER_CONFIG.basic.price);
  if (upgradeTotalEl) upgradeTotalEl.textContent = formatBRL(OFFER_CONFIG.upgrade.price);
  if (completeCta) completeCta.href = OFFER_CONFIG.complete.checkoutUrl;
  if (basicCta) basicCta.href = OFFER_CONFIG.basic.checkoutUrl;
  if (upgradeAcceptBtn) {
    upgradeAcceptBtn.href = OFFER_CONFIG.upgrade.checkoutUrl;
    upgradeAcceptBtn.textContent = `Sim, quero a Coleção Completa por ${formatBRL(OFFER_CONFIG.upgrade.price)} →`;
  }
  if (upgradeDeclineBtn) {
    upgradeDeclineBtn.href = OFFER_CONFIG.basic.checkoutUrl;
    upgradeDeclineBtn.textContent = `Prefiro levar apenas o Atlas por ${formatBRL(OFFER_CONFIG.basic.price)}`;
  }

  const upgradeDialog = $('upgrade-dialog');
  const closeUpgrade = $('close-upgrade');

  if (basicCta && upgradeDialog) {
    basicCta.addEventListener('click', e => {
      if (!e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
        e.preventDefault();
        upgradeDialog.showModal();
        document.body.classList.add('modal-open');
      }
    });
  }
  if (closeUpgrade && upgradeDialog) {
    closeUpgrade.onclick = () => upgradeDialog.close();
  }
  if (completeCta) {
    completeCta.addEventListener('click', e => handleCheckoutClick(e, 'complete'));
  }
  if (upgradeAcceptBtn) {
    upgradeAcceptBtn.addEventListener('click', e => handleCheckoutClick(e, 'upgrade', upgradeDialog));
  }
  if (upgradeDeclineBtn) {
    upgradeDeclineBtn.addEventListener('click', e => handleCheckoutClick(e, 'basic', upgradeDialog));
  }

  [modal, upgradeDialog].forEach(d => {
    if (!d) return;
    d.addEventListener('click', e => {
      if (e.target === d) d.close();
    });
    d.addEventListener('close', () => document.body.classList.remove('modal-open'));
  });
})();
