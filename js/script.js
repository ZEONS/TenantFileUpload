(() => {
  'use strict';

  const MAX_SIZE = 10 * 1024 * 1024; // 10MB
  const ALLOWED_EXT = ['pdf', 'jpg', 'jpeg', 'png'];

  const CONSENT_DOCS = [
    { id: 'c1', name: '개인정보수집이용 및 제3자 제공동의서', target: '양식 참조', help: '재계약 심사를 위해 개인정보 수집·이용에 동의하는 서류입니다.', template: true },
    { id: 'c2', name: '금융정보제공동의서', target: '양식 참조', help: '임대료 지원 심사를 위한 금융정보 조회 동의 서류입니다.', template: true },
    { id: 'c3', name: '서약서', target: '양식 참조', help: '재계약 관련 준수사항 서약 서류입니다.', template: true },
  ];

  const OPTIONAL_DOCS = [
    { id: 'd1', name: '주민등록등본', target: '본인', help: null },
    { id: 'd2', name: '가족관계증명서', target: '본인', help: '주민등록등본으로 세대 확인이 어려운 경우 제출합니다.' },
    { id: 'd3', name: '배우자 주민등록등본', target: '배우자', help: '배우자가 세대 분리되어 있는 경우 제출합니다.' },
    { id: 'd4', name: '수급자 증명서', target: '해당 시', help: null },
    { id: 'd5', name: '한부모가족 증명서', target: '해당 시', help: null },
    { id: 'd6', name: '임신진단서', target: '본인/세대구성원', help: '임신 중인 세대구성원이 있는 경우 제출합니다.' },
    { id: 'd7', name: '외국인등록사실증명서', target: '배우자', help: '배우자가 외국인인 경우 제출합니다.' },
    { id: 'd8', name: '기타', target: '자유 첨부', help: null },
  ];

  const state = { files: {} }; // id -> File

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function fmtSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }

  function extOf(filename) {
    const parts = filename.split('.');
    return parts.length > 1 ? parts.pop().toLowerCase() : '';
  }

  function showToast(msg, isError = false) {
    const toast = $('#toast');
    toast.textContent = msg;
    toast.classList.toggle('is-error', isError);
    toast.classList.add('is-visible');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => toast.classList.remove('is-visible'), 2400);
  }

  function docCard(doc, required) {
    const card = document.createElement('div');
    card.className = 'doc-card';
    card.dataset.id = doc.id;

    const tagHtml = required
      ? `<span class="tag-req">필수</span>`
      : `<span class="tag-opt">선택</span>`;
    const helpHtml = doc.help
      ? `<span class="help-dot" title="${doc.help}">?</span>`
      : '';
    const templateBtn = doc.template
      ? `<button type="button" class="btn btn--outline-primary btn--sm" data-action="template">양식다운로드</button>`
      : '';

    card.innerHTML = `
      <div class="doc-card__info">
        <div class="doc-card__name">${doc.name} ${tagHtml} ${helpHtml}</div>
        <div class="doc-card__target">대상: ${doc.target}</div>
      </div>
      <div class="doc-card__actions">
        ${templateBtn}
        <button type="button" class="btn btn--ghost btn--sm" data-action="browse">찾아보기</button>
        <span class="file-check" data-role="check">✓ 업로드됨</span>
      </div>
      <div class="doc-card__filebox">
        <input type="file" class="visually-hidden-input" data-role="input" accept=".pdf,.jpg,.jpeg,.png" style="display:none;">
        <div class="file-drop" data-role="drop">
          <div class="file-drop__meta">
            <span class="fname" data-role="fname"></span>
            <span class="fsize" data-role="fsize"></span>
          </div>
          <button type="button" class="file-drop__remove" data-action="remove" title="삭제">✕</button>
        </div>
      </div>
    `;

    const input = $('[data-role="input"]', card);
    const dropZone = card;
    const drop = $('[data-role="drop"]', card);
    const check = $('[data-role="check"]', card);

    const browseBtn = $('[data-action="browse"]', card);
    browseBtn.addEventListener('click', () => input.click());

    input.addEventListener('change', () => {
      if (input.files && input.files[0]) handleFile(doc, input.files[0]);
    });

    const templateBtnEl = $('[data-action="template"]', card);
    if (templateBtnEl) {
      templateBtnEl.addEventListener('click', () => {
        showToast(`'${doc.name}' 양식 파일을 다운로드합니다.`);
      });
    }

    $('[data-action="remove"]', card).addEventListener('click', () => {
      delete state.files[doc.id];
      input.value = '';
      drop.classList.remove('is-visible');
      check.classList.remove('is-visible');
      updateProgress();
    });

    ['dragenter', 'dragover'].forEach(evt => {
      dropZone.addEventListener(evt, e => {
        e.preventDefault();
        dropZone.classList.add('is-dragover');
      });
    });
    ['dragleave', 'dragend', 'drop'].forEach(evt => {
      dropZone.addEventListener(evt, e => {
        e.preventDefault();
        dropZone.classList.remove('is-dragover');
      });
    });
    dropZone.addEventListener('drop', e => {
      const f = e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) handleFile(doc, f);
    });

    function handleFile(doc, file) {
      const ext = extOf(file.name);
      if (!ALLOWED_EXT.includes(ext)) {
        showToast('PDF, JPG, PNG 파일만 업로드할 수 있습니다.', true);
        return;
      }
      if (file.size > MAX_SIZE) {
        showToast('파일 용량은 10MB를 넘을 수 없습니다.', true);
        return;
      }
      state.files[doc.id] = file;
      $('[data-role="fname"]', card).textContent = file.name;
      $('[data-role="fsize"]', card).textContent = fmtSize(file.size);
      drop.classList.add('is-visible');
      check.classList.add('is-visible');
      updateProgress();
    }

    return card;
  }

  function renderLists() {
    const consentList = $('#consentList');
    const docList = $('#docList');
    CONSENT_DOCS.forEach(doc => consentList.appendChild(docCard(doc, true)));
    OPTIONAL_DOCS.forEach(doc => docList.appendChild(docCard(doc, false)));
  }

  function updateProgress() {
    const consentDone = CONSENT_DOCS.filter(d => state.files[d.id]).length;
    const docDone = OPTIONAL_DOCS.filter(d => state.files[d.id]).length;

    $('#consentCount').textContent = `${consentDone} / ${CONSENT_DOCS.length}`;
    $('#docCount').textContent = `${docDone} / ${OPTIONAL_DOCS.length}`;
    $('#consentBar').style.width = `${(consentDone / CONSENT_DOCS.length) * 100}%`;
    $('#docBar').style.width = `${(docDone / OPTIONAL_DOCS.length) * 100}%`;

    const submitBtn = $('#submitBtn');
    const hint = $('#submitHint');
    const allRequiredDone = consentDone === CONSENT_DOCS.length;
    submitBtn.disabled = !allRequiredDone;
    hint.textContent = allRequiredDone
      ? '필수 서류가 모두 준비되었습니다. 제출하기를 눌러주세요.'
      : `필수 동의서 3종을 모두 업로드해야 제출할 수 있습니다. (남은 항목 ${CONSENT_DOCS.length - consentDone}개)`;

    updateStepper(allRequiredDone, consentDone, docDone);
  }

  function updateStepper(allRequiredDone, consentDone, docDone) {
    const steps = $$('.stepper__step');
    steps.forEach(s => s.classList.remove('is-active', 'is-done'));
    steps[0].classList.add('is-done');
    if (consentDone > 0 || docDone > 0) steps[1].classList.add(allRequiredDone ? 'is-done' : 'is-active');
    else steps[1].classList.add('is-active');
    if (allRequiredDone) {
      steps[2].classList.add('is-active');
    }
  }

  function collectFileList() {
    const items = [];
    [...CONSENT_DOCS, ...OPTIONAL_DOCS].forEach(d => {
      if (state.files[d.id]) items.push({ name: d.name, filename: state.files[d.id].name });
    });
    return items;
  }

  function openModal(el) { el.classList.add('is-open'); }
  function closeModal(el) { el.classList.remove('is-open'); }

  function initPhoneInputs() {
    ['#phone2', '#phone3'].forEach(sel => {
      $(sel).addEventListener('input', e => {
        e.target.value = e.target.value.replace(/[^0-9]/g, '');
      });
    });
  }

  function initSubmitFlow() {
    $('#submitBtn').addEventListener('click', () => {
      const items = collectFileList();
      const list = $('#confirmList');
      list.innerHTML = items.map(i => `<li><span>${i.name}</span><span>${i.filename}</span></li>`).join('');
      openModal($('#confirmModal'));
    });

    $('#cancelSubmit').addEventListener('click', () => closeModal($('#confirmModal')));

    $('#confirmSubmit').addEventListener('click', () => {
      closeModal($('#confirmModal'));
      const receiptNo = 'RC' + Date.now().toString().slice(-8);
      $('#receiptNo').textContent = receiptNo;
      openModal($('#doneModal'));
      $$('.stepper__step').forEach(s => { s.classList.remove('is-active'); s.classList.add('is-done'); });
    });

    $('#closeDone').addEventListener('click', () => closeModal($('#doneModal')));

    $('#saveDraftBtn').addEventListener('click', () => showToast('임시저장 되었습니다.'));
    $('#logoutBtn').addEventListener('click', () => showToast('처음 화면으로 돌아갑니다.'));

    [$('#confirmModal'), $('#doneModal')].forEach(overlay => {
      overlay.addEventListener('click', e => {
        if (e.target === overlay) closeModal(overlay);
      });
    });
  }

  function init() {
    renderLists();
    initPhoneInputs();
    initSubmitFlow();
    updateProgress();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
