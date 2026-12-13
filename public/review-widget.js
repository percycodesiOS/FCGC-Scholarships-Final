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
  var DISMISSED_KEY = 'fcgc_review_dismissed';
  var NAME_KEY = 'fcgc_review_name';
  var ROLE_KEY = 'fcgc_review_role';
  var NOTES_KEY = 'fcgc_review_session_notes';

  var params = new URLSearchParams(window.location.search || '');
  var reviewParam = params.get('review');
  if (reviewParam === '0' || reviewParam === 'off') {
    try {
      sessionStorage.removeItem(SESSION_KEY);
      sessionStorage.setItem(DISMISSED_KEY, '1');
    } catch (_) {}
    return;
  }
  if (reviewParam === '1' || reviewParam === 'true') {
    try {
      sessionStorage.removeItem(DISMISSED_KEY);
      sessionStorage.setItem(SESSION_KEY, '1');
    } catch (_) {}
  }

  var active = false;
  try {
    var dismissed = sessionStorage.getItem(DISMISSED_KEY) === '1';
    active = (DEFAULT_REVIEW_MODE && !dismissed) || sessionStorage.getItem(SESSION_KEY) === '1';
  } catch (_) {
    active = DEFAULT_REVIEW_MODE || reviewParam === '1' || reviewParam === 'true';
  }
  if (!active) return;

  var SECTION_OPTIONS = [
    'Home Page (Overview & Eligibility)',
    'Cover Letter & Acknowledgments',
    'Section 1: Applicant Information',
    'Section 2: Family Information',
    'Section 3: Education & Activities',
    'Section 4: Financial Information',
    'Section 5: Reference',
    'Section 6: Essay & Signatures',
    'Final Steps: Uploads, Review & Submit',
    'Interview Scoring Portal (/score)',
    'General / Overall Website'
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
      ['finish', 'Final Steps: Uploads, Review & Submit'],
      ['essay', 'Section 6: Essay & Signatures'],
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
      // Keep review mode attached to the Apply button when triggered via ?review=1.
      var applyLinks = document.querySelectorAll('a[href="/apply/"], a[href="/apply"]');
      for (var i = 0; i < applyLinks.length; i++) {
        applyLinks[i].setAttribute('href', '/apply/?review=1');
      }
    }

    var root = document.createElement('div');
    root.className = 'fcgc-rv-root';
    root.setAttribute('role', 'region');
    root.setAttribute('aria-label', 'Committee review feedback');

    var pill = document.createElement('button');
    pill.type = 'button';
    pill.className = 'fcgc-rv-pill';
    pill.setAttribute('aria-expanded', 'false');

    var dot = document.createElement('span');
    dot.className = 'fcgc-rv-dot';
    dot.setAttribute('aria-hidden', 'true');

    var pillLabel = document.createElement('span');
    pillLabel.textContent = 'Review Feedback';

    var badge = document.createElement('span');
    badge.className = 'fcgc-rv-badge';
    badge.hidden = true;

    pill.appendChild(dot);
    pill.appendChild(pillLabel);
    pill.appendChild(badge);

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
    closeBtn.setAttribute('aria-label', 'Close review feedback drawer');
    closeBtn.textContent = '×';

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

    var exitBtn = document.createElement('button');
    exitBtn.type = 'button';
    exitBtn.className = 'fcgc-rv-exit';
    exitBtn.textContent = 'Hide for this session';

    actions.appendChild(submitBtn);
    actions.appendChild(exitBtn);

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
    foot.textContent = 'Submit as many individual notes as you like while clicking through the site.';

    drawer.appendChild(head);
    drawer.appendChild(form);
    drawer.appendChild(foot);

    root.appendChild(drawer);
    root.appendChild(pill);
    document.body.appendChild(root);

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

    function openDrawer() {
      sectionSelect.value = detectCurrentSection();
      drawer.hidden = false;
      pill.setAttribute('aria-expanded', 'true');
      statusEl.hidden = true;
      if (!nameInput.value.trim()) {
        nameInput.focus();
      } else {
        commentArea.focus();
      }
    }

    function closeDrawer() {
      drawer.hidden = true;
      pill.setAttribute('aria-expanded', 'false');
    }

    pill.addEventListener('click', function () {
      if (drawer.hidden) openDrawer();
      else closeDrawer();
    });

    closeBtn.addEventListener('click', closeDrawer);

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !drawer.hidden) {
        closeDrawer();
      }
    });

    exitBtn.addEventListener('click', function () {
      try {
        sessionStorage.removeItem(SESSION_KEY);
        sessionStorage.setItem(DISMISSED_KEY, '1');
      } catch (_) {}
      root.remove();
    });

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

    renderSessionNotes();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
