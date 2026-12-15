(function () {
  'use strict';

  // Single toggle to turn the floating Committee Review Feedback widget on or off by default across the main site.
  // Flip to false before student launch (reviewers can still open ?review=1 anytime when false).
  var DEFAULT_REVIEW_MODE = true;

  var path = window.location.pathname || '/';
  if (path.indexOf('/manage') === 0 || path.indexOf('/admin') === 0 || path.indexOf('/handoff') === 0) {
    return;
  }

  var SESSION_KEY = 'fcgc_review_mode';
  var MINIMIZED_KEY = 'fcgc_review_minimized';
  var NAME_KEY = 'fcgc_review_name';
  var ROLE_KEY = 'fcgc_review_role';
  var NOTES_KEY = 'fcgc_review_session_notes';

  var params = new URLSearchParams(window.location.search || '');
  var reviewParam = params.get('review');
  if (reviewParam === '0' || reviewParam === 'off') {
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch (_) {}
    if (!DEFAULT_REVIEW_MODE) return;
  }
  if (reviewParam === '1' || reviewParam === 'true') {
    try {
      sessionStorage.setItem(SESSION_KEY, '1');
    } catch (_) {}
  }

  var active = false;
  try {
    active = DEFAULT_REVIEW_MODE || sessionStorage.getItem(SESSION_KEY) === '1';
  } catch (_) {
    active = DEFAULT_REVIEW_MODE || reviewParam === '1' || reviewParam === 'true';
  }
  if (!active) return;

  var inFrame = false;
  try {
    inFrame = window.self !== window.top;
  } catch (_) {
    inFrame = true;
  }

  var SECTION_OPTIONS = [
    'Home Page (Overview & Eligibility)',
    'Cover Letter & Acknowledgments',
    'Section 1: Applicant Information',
    'Section 2: Family Information',
    'Section 3: Education & Activities',
    'Section 4: Financial Information',
    'Section 5: Reference',
    'Section 6: Personal Essay & Notes',
    'Final Steps: Uploads, Review, Sign & Submit',
    'Interview Scoring Portal (/score)',
    'General / Overall Website'
  ];

  var SECTION_TARGETS = [
    ['overview', 'Home Page (Overview & Eligibility)'],
    ['eligibility', 'Home Page (Overview & Eligibility)'],
    ['begin', 'Home Page (Overview & Eligibility)'],
    ['prepare', 'Home Page (Overview & Eligibility)'],
    ['questions', 'Home Page (Overview & Eligibility)'],
    ['coverLetterGate', 'Cover Letter & Acknowledgments'],
    ['applicant', 'Section 1: Applicant Information'],
    ['family', 'Section 2: Family Information'],
    ['education', 'Section 3: Education & Activities'],
    ['financial', 'Section 4: Financial Information'],
    ['reference', 'Section 5: Reference'],
    ['essay', 'Section 6: Personal Essay & Notes'],
    ['finish', 'Final Steps: Uploads, Review, Sign & Submit']
  ];

  function detectCurrentSection() {
    var p = window.location.pathname || '/';
    if (p.indexOf('/score') === 0) {
      return 'Interview Scoring Portal (/score)';
    }
    if (p.indexOf('/apply') !== 0) {
      return 'Home Page (Overview & Eligibility)';
    }
    var gate = document.getElementById('coverLetterGate');
    if (gate && !gate.hidden && gate.offsetParent !== null) {
      return 'Cover Letter & Acknowledgments';
    }
    var anchors = [
      ['finish', 'Final Steps: Uploads, Review, Sign & Submit'],
      ['essay', 'Section 6: Personal Essay & Notes'],
      ['reference', 'Section 5: Reference'],
      ['financial', 'Section 4: Financial Information'],
      ['education', 'Section 3: Education & Activities'],
      ['family', 'Section 2: Family Information'],
      ['applicant', 'Section 1: Applicant Information']
    ];
    var best = 'Section 1: Applicant Information';
    for (var i = 0; i < anchors.length; i++) {
      var el = document.getElementById(anchors[i][0]);
      if (el) {
        var rect = el.getBoundingClientRect();
        if (rect.top <= window.innerHeight * 0.45) {
          best = anchors[i][1];
          break;
        }
      }
    }
    return best;
  }

  function loadSessionNotes() {
    try {
      var raw = sessionStorage.getItem(NOTES_KEY);
      var parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function saveSessionNotes(list) {
    try {
      sessionStorage.setItem(NOTES_KEY, JSON.stringify(list.slice(0, 30)));
    } catch (_) {}
  }

  function init() {
    if (!DEFAULT_REVIEW_MODE) {
      var applyLinks = document.querySelectorAll('a[href="/apply/"], a[href="/apply"]');
      for (var i = 0; i < applyLinks.length; i++) {
        applyLinks[i].setAttribute('href', '/apply/?review=1');
      }
    }

    var root = document.createElement('div');
    root.className = 'fcgc-rv-root' + (inFrame ? ' fcgc-rv-in-frame' : '');
    root.setAttribute('role', 'region');
    root.setAttribute('aria-label', 'Committee review feedback');

    var pillWrap = document.createElement('div');
    pillWrap.className = 'fcgc-rv-pill-wrap';

    var pill = document.createElement('button');
    pill.type = 'button';
    pill.className = 'fcgc-rv-pill';
    pill.setAttribute('aria-expanded', 'false');

    var dot = document.createElement('span');
    dot.className = 'fcgc-rv-dot';
    dot.setAttribute('aria-hidden', 'true');

    var pillLabel = document.createElement('span');
    pillLabel.className = 'fcgc-rv-pill-label';
    pillLabel.textContent = 'Review Feedback';

    var badge = document.createElement('span');
    badge.className = 'fcgc-rv-badge';
    badge.hidden = true;

    pill.appendChild(dot);
    pill.appendChild(pillLabel);
    pill.appendChild(badge);

    var minBtn = document.createElement('button');
    minBtn.type = 'button';
    minBtn.className = 'fcgc-rv-min-toggle';
    minBtn.setAttribute('aria-label', 'Minimize feedback button');
    minBtn.title = 'Minimize feedback button';
    minBtn.textContent = '–';

    pillWrap.appendChild(pill);
    pillWrap.appendChild(minBtn);

    var drawer = document.createElement('div');
    drawer.className = 'fcgc-rv-drawer';
    drawer.hidden = true;

    var head = document.createElement('div');
    head.className = 'fcgc-rv-head';
    var headText = document.createElement('div');
    var eyebrow = document.createElement('p');
    eyebrow.className = 'fcgc-rv-eyebrow';
    eyebrow.textContent = 'REVIEW & TEST FEEDBACK';
    var title = document.createElement('h3');
    title.className = 'fcgc-rv-title';
    title.textContent = 'Leave a note on this page';
    var sub = document.createElement('p');
    sub.className = 'fcgc-rv-sub';
    sub.textContent = 'Every note saves directly to one shared review log for Kenny and the Foundation.';
    headText.appendChild(eyebrow);
    headText.appendChild(title);
    headText.appendChild(sub);

    var closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'fcgc-rv-close';
    closeBtn.setAttribute('aria-label', 'Minimize review feedback drawer');
    closeBtn.title = 'Minimize';
    closeBtn.textContent = '–';

    head.appendChild(headText);
    head.appendChild(closeBtn);

    var form = document.createElement('form');
    form.className = 'fcgc-rv-body';

    var row1 = document.createElement('div');
    row1.className = 'fcgc-rv-row';

    var nameField = document.createElement('label');
    nameField.className = 'fcgc-rv-field';
    nameField.textContent = 'Your name';
    var nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.maxLength = 80;
    nameInput.required = true;
    nameInput.placeholder = 'Your name';
    try { nameInput.value = localStorage.getItem(NAME_KEY) || ''; } catch (_) {}
    nameField.appendChild(nameInput);

    var roleField = document.createElement('label');
    roleField.className = 'fcgc-rv-field';
    roleField.textContent = 'Role';
    var roleSelect = document.createElement('select');
    var ALLOWED_ROLES = ['Committee Member', 'Student Run', 'Other'];
    ALLOWED_ROLES.forEach(function (r) {
      var opt = document.createElement('option');
      opt.value = r;
      opt.textContent = r;
      roleSelect.appendChild(opt);
    });
    try {
      var savedRole = localStorage.getItem(ROLE_KEY);
      if (savedRole && ALLOWED_ROLES.indexOf(savedRole) !== -1) {
        roleSelect.value = savedRole;
      } else {
        roleSelect.value = 'Committee Member';
      }
    } catch (_) {}
    roleField.appendChild(roleSelect);

    row1.appendChild(nameField);
    row1.appendChild(roleField);

    var sectionField = document.createElement('label');
    sectionField.className = 'fcgc-rv-field';
    sectionField.textContent = 'Page or section';
    var sectionSelect = document.createElement('select');
    SECTION_OPTIONS.forEach(function (s) {
      var opt = document.createElement('option');
      opt.value = s;
      opt.textContent = s;
      sectionSelect.appendChild(opt);
    });
    sectionField.appendChild(sectionSelect);

    var catField = document.createElement('label');
    catField.className = 'fcgc-rv-field';
    catField.textContent = 'Type of feedback';
    var catSelect = document.createElement('select');
    [
      ['question', 'Question'],
      ['edit', 'Wording / Edit Suggestion'],
      ['bug', 'Technical / Issue'],
      ['approval', 'Looks Good / Approval']
    ].forEach(function (pair) {
      var opt = document.createElement('option');
      opt.value = pair[0];
      opt.textContent = pair[1];
      catSelect.appendChild(opt);
    });
    catField.appendChild(catSelect);

    var commentField = document.createElement('label');
    commentField.className = 'fcgc-rv-field';
    commentField.textContent = 'Your feedback or question';
    var commentArea = document.createElement('textarea');
    commentArea.maxLength = 4000;
    commentArea.required = true;
    commentArea.placeholder = 'Share any wording change, question, hangup, or suggestion for this section...';
    commentField.appendChild(commentArea);

    var hpWrap = document.createElement('div');
    hpWrap.className = 'fcgc-rv-hp';
    hpWrap.setAttribute('aria-hidden', 'true');
    var hpInput = document.createElement('input');
    hpInput.type = 'text';
    hpInput.tabIndex = -1;
    hpInput.autocomplete = 'off';
    hpWrap.appendChild(hpInput);

    var statusEl = document.createElement('p');
    statusEl.className = 'fcgc-rv-status';
    statusEl.setAttribute('role', 'status');
    statusEl.hidden = true;

    var actions = document.createElement('div');
    actions.className = 'fcgc-rv-actions';

    var submitBtn = document.createElement('button');
    submitBtn.type = 'submit';
    submitBtn.className = 'fcgc-rv-submit';
    submitBtn.textContent = 'Save note';

    var minimizeDrawerBtn = document.createElement('button');
    minimizeDrawerBtn.type = 'button';
    minimizeDrawerBtn.className = 'fcgc-rv-exit';
    minimizeDrawerBtn.textContent = 'Minimize';

    actions.appendChild(submitBtn);
    actions.appendChild(minimizeDrawerBtn);

    var logWrap = document.createElement('div');
    logWrap.className = 'fcgc-rv-log';
    logWrap.hidden = true;
    var logHeading = document.createElement('h4');
    logHeading.textContent = 'Notes you saved this session';
    var logList = document.createElement('ul');
    logWrap.appendChild(logHeading);
    logWrap.appendChild(logList);

    form.appendChild(row1);
    form.appendChild(sectionField);
    form.appendChild(catField);
    form.appendChild(commentField);
    form.appendChild(hpWrap);
    form.appendChild(statusEl);
    form.appendChild(actions);
    form.appendChild(logWrap);

    var foot = document.createElement('div');
    foot.className = 'fcgc-rv-foot';
    foot.textContent = 'Minimize anytime and tap the Feedback tab to reopen whenever you spot something.';

    drawer.appendChild(head);
    drawer.appendChild(form);
    drawer.appendChild(foot);

    root.appendChild(drawer);
    root.appendChild(pillWrap);

    var isMutating = false;
    var mountScheduled = false;

    var isMinimized = false;
    try {
      isMinimized = sessionStorage.getItem(MINIMIZED_KEY) === '1';
    } catch (_) {}

    function applyMinimized(flag) {
      isMinimized = !!flag;
      root.classList.toggle('fcgc-rv-minimized', isMinimized);
      pillLabel.textContent = isMinimized ? 'Feedback' : 'Review Feedback';
      minBtn.hidden = isMinimized;
      try {
        if (isMinimized) sessionStorage.setItem(MINIMIZED_KEY, '1');
        else sessionStorage.removeItem(MINIMIZED_KEY);
      } catch (_) {}
    }

    function renderSessionNotes() {
      var notes = loadSessionNotes();
      if (notes.length > 0) {
        badge.textContent = String(notes.length);
        badge.hidden = false;
        logWrap.hidden = false;
        logList.textContent = '';
        notes.slice(0, 6).forEach(function (n) {
          var li = document.createElement('li');
          var strong = document.createElement('strong');
          strong.textContent = n.section;
          var txt = document.createElement('span');
          txt.textContent = n.comment;
          li.appendChild(strong);
          li.appendChild(txt);
          logList.appendChild(li);
        });
      } else {
        badge.hidden = true;
        logWrap.hidden = true;
      }
    }

    function openDrawer(forcedSection, anchorEl) {
      applyMinimized(false);
      sectionSelect.value = forcedSection || detectCurrentSection();
      if (anchorEl && anchorEl.parentNode) {
        // Open the feedback panel inline right under the section button (zero pop-ups, works in iframe and direct views).
        drawer.classList.add('fcgc-rv-inline-drawer');
        anchorEl.parentNode.insertBefore(drawer, anchorEl.nextSibling);
      } else {
        drawer.classList.remove('fcgc-rv-inline-drawer');
        if (drawer.parentNode !== root) {
          root.insertBefore(drawer, pillWrap);
        }
      }
      drawer.hidden = false;
      pill.setAttribute('aria-expanded', 'true');
      statusEl.hidden = true;
      if (anchorEl || inFrame) {
        try { drawer.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (_) {}
      }
      if (!nameInput.value.trim()) {
        nameInput.focus();
      } else {
        commentArea.focus();
      }
    }

    function closeDrawer(alsoMinimize) {
      drawer.hidden = true;
      drawer.classList.remove('fcgc-rv-inline-drawer');
      if (drawer.parentNode !== root) {
        root.insertBefore(drawer, pillWrap);
      }
      pill.setAttribute('aria-expanded', 'false');
      if (alsoMinimize) {
        applyMinimized(true);
      }
    }

    pill.addEventListener('click', function () {
      if (drawer.hidden) openDrawer();
      else closeDrawer(false);
    });

    minBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      closeDrawer(true);
    });

    closeBtn.addEventListener('click', function () {
      closeDrawer(true);
    });

    minimizeDrawerBtn.addEventListener('click', function () {
      closeDrawer(true);
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !drawer.hidden) {
        closeDrawer(false);
      }
    });

    // Attach gold "Feedback on this section" buttons to every section on both the main page and /apply/ (works in iframe and direct views, zero pop-ups).
    function attachSectionTriggers() {
      for (var i = 0; i < SECTION_TARGETS.length; i++) {
        var secId = SECTION_TARGETS[i][0];
        var secLabel = SECTION_TARGETS[i][1];
        var container = document.getElementById(secId);
        if (!container || container.querySelector('.fcgc-rv-sec-bar')) continue;
        var anchor = null;
        if (secId === 'overview') {
          anchor = container.querySelector('.hero-note') || container.querySelector('h1');
        } else {
          anchor = container.querySelector('h2');
        }
        if (!anchor) continue;
        var bar = document.createElement('div');
        bar.className = 'fcgc-rv-sec-bar' + (secId === 'overview' || secId === 'begin' ? ' fcgc-rv-sec-bar-dark' : '');
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'fcgc-rv-sec-btn';
        var secDot = document.createElement('span');
        secDot.className = 'fcgc-rv-sec-dot';
        secDot.setAttribute('aria-hidden', 'true');
        var secText = document.createElement('span');
        secText.textContent = 'Feedback on this section';
        btn.appendChild(secDot);
        btn.appendChild(secText);
        (function (label, barEl) {
          btn.addEventListener('click', function () {
            openDrawer(label, barEl);
          });
        })(secLabel, bar);
        bar.appendChild(btn);
        anchor.insertAdjacentElement('afterend', bar);
      }
    }

    function ensureMounted() {
      if (isMutating || !document.body) return;
      isMutating = true;
      try {
        if (!document.body.contains(root)) {
          document.body.appendChild(root);
        }
        attachSectionTriggers();
      } finally {
        isMutating = false;
      }
    }

    function scheduleEnsureMounted() {
      if (mountScheduled) return;
      mountScheduled = true;
      var run = function () {
        mountScheduled = false;
        ensureMounted();
      };
      if (typeof window.requestAnimationFrame === 'function') {
        window.requestAnimationFrame(run);
      } else {
        setTimeout(run, 50);
      }
    }

    function startObservers() {
      if (!('MutationObserver' in window) || !document.body) return;
      var bodyObs = new MutationObserver(function () {
        if (isMutating) return;
        if (!document.body.contains(root)) {
          scheduleEnsureMounted();
          return;
        }
        for (var i = 0; i < SECTION_TARGETS.length; i++) {
          var el = document.getElementById(SECTION_TARGETS[i][0]);
          if (el && !el.querySelector('.fcgc-rv-sec-bar')) {
            scheduleEnsureMounted();
            return;
          }
        }
      });
      bodyObs.observe(document.body, { childList: true, subtree: true });
    }

    var isStaticApply = path.indexOf('/apply') === 0;
    if (isStaticApply) {
      ensureMounted();
      startObservers();
    } else {
      // Wait until React finishes hydrating on the main site so foreign nodes never trigger hydration recovery or get stripped.
      var mountAfterHydration = function () {
        setTimeout(function () {
          ensureMounted();
          startObservers();
        }, 120);
        setTimeout(ensureMounted, 600);
        setTimeout(ensureMounted, 1600);
      };
      if (document.readyState === 'complete') {
        mountAfterHydration();
      } else {
        window.addEventListener('load', mountAfterHydration, { once: true });
      }
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var reviewerName = nameInput.value.trim();
      var reviewerRole = roleSelect.value;
      var section = sectionSelect.value;
      var category = catSelect.value;
      var comment = commentArea.value.trim();

      if (!reviewerName) {
        statusEl.textContent = 'Please enter your name first.';
        statusEl.className = 'fcgc-rv-status err';
        statusEl.hidden = false;
        nameInput.focus();
        return;
      }
      if (comment.length < 2) {
        statusEl.textContent = 'Please write a short note or question.';
        statusEl.className = 'fcgc-rv-status err';
        statusEl.hidden = false;
        commentArea.focus();
        return;
      }

      try {
        localStorage.setItem(NAME_KEY, reviewerName);
        localStorage.setItem(ROLE_KEY, reviewerRole);
      } catch (_) {}

      submitBtn.disabled = true;
      submitBtn.textContent = 'Saving...';
      statusEl.hidden = true;

      fetch('/api/review-feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reviewerName: reviewerName,
          reviewerRole: reviewerRole,
          page: window.location.pathname || '/',
          section: section,
          category: category,
          comment: comment,
          website: hpInput.value
        })
      })
        .then(function (res) {
          return res.json().then(function (data) {
            if (!res.ok) throw new Error((data && data.error) || 'Could not save note.');
            return data;
          });
        })
        .then(function () {
          var notes = loadSessionNotes();
          notes.unshift({ section: section, comment: comment, at: new Date().toISOString() });
          saveSessionNotes(notes);
          renderSessionNotes();
          commentArea.value = '';
          statusEl.textContent = 'Saved! Your note has been logged for Janet and Kenny.';
          statusEl.className = 'fcgc-rv-status ok';
          statusEl.hidden = false;
        })
        .catch(function (err) {
          statusEl.textContent = (err && err.message) || 'Could not save note. Please try again.';
          statusEl.className = 'fcgc-rv-status err';
          statusEl.hidden = false;
        })
        .finally(function () {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Save note';
        });
    });

    applyMinimized(isMinimized);
    renderSessionNotes();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
