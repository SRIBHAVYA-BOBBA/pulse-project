(function () {
  'use strict';

  const CHECKIN_KEY = 'dailyCheckin';
  const USER_PROFILE_KEY = 'userProfile';

  function getTodayKey() {
    const now = new Date();
    return now.toISOString().slice(0, 10); // "YYYY-MM-DD"
  }

  function getUserProfile() {
    try {
      const raw = localStorage.getItem(USER_PROFILE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function saveUserProfile(profile) {
    localStorage.setItem(USER_PROFILE_KEY, JSON.stringify(profile));
  }

  function hasNickname() {
    const p = getUserProfile();
    return !!(p && p.nickname && p.nickname.trim());
  }

  function addCheckinDate(dateKey) {
    const p = getUserProfile() || { nickname: '', checkinDates: [] };
    if (!p.checkinDates) p.checkinDates = [];
    if (!p.checkinDates.includes(dateKey)) {
      p.checkinDates.push(dateKey);
      p.checkinDates.sort();
      saveUserProfile(p);
    }
  }

  function getCheckinCount() {
    const p = getUserProfile();
    return (p && p.checkinDates) ? p.checkinDates.length : 0;
  }

  function resetProfile() {
    localStorage.removeItem(USER_PROFILE_KEY);
    localStorage.removeItem(CHECKIN_KEY);
    window.location.reload();
  }

  function formatDisplayDate(dateStr) {
    const date = new Date(dateStr + 'T12:00:00');
    return date.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  }

  function getStoredCheckin() {
    try {
      const raw = localStorage.getItem(CHECKIN_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function saveCheckin(dateKey, mood) {
    const data = {
      date: dateKey,
      mood: mood,
      checkedIn: true
    };
    localStorage.setItem(CHECKIN_KEY, JSON.stringify(data));
  }

  function isCheckedInToday() {
    const stored = getStoredCheckin();
    if (!stored || !stored.checkedIn) return false;
    return stored.date === getTodayKey();
  }

  function initDateDisplay() {
    const el = document.getElementById('checkin-date');
    if (el) {
      el.textContent = formatDisplayDate(getTodayKey());
    }
  }

  function highlightMood(mood) {
    document.querySelectorAll('.mood-option').forEach(function (el) {
      el.classList.toggle('mood-highlighted', el.dataset.mood === mood);
    });
  }

  function showCheckedInState(message, mood) {
    const formContainer = document.getElementById('checkin-form-container');
    const focusSection = document.getElementById('focus-area-section');
    const focusNicknameEl = document.getElementById('focus-nickname');

    if (formContainer) formContainer.classList.add('d-none');
    if (focusSection) {
      focusSection.classList.remove('d-none');
      var p = getUserProfile();
      if (focusNicknameEl && p && p.nickname) {
        focusNicknameEl.textContent = p.nickname.trim();
      }
    }

    if (mood) {
      var radio = document.querySelector('input[name="mood"][value="' + mood + '"]');
      if (radio) radio.checked = true;
      highlightMood(mood);
    }
  }

  function showFormState() {
    const messageEl = document.getElementById('checkin-message');
    if (messageEl) messageEl.classList.add('d-none');
  }

  function handleSubmit(e) {
    e.preventDefault();
    const form = document.getElementById('mood-form');
    const selected = form && form.querySelector('input[name="mood"]:checked');
    if (!selected) return;

    const mood = selected.value;
    const todayKey = getTodayKey();

    saveCheckin(todayKey, mood);
    addCheckinDate(todayKey);
    showCheckedInState('Check-in saved for today.', mood);
    updateWelcomeDisplay();
  }

  function openConnectionSidebar() {
    var sidebar = document.getElementById('connection-sidebar');
    var overlay = document.getElementById('connection-sidebar-overlay');
    if (sidebar) sidebar.classList.add('open');
    if (overlay) overlay.classList.add('show');
    document.body.style.overflow = 'hidden';
  }

  function closeConnectionSidebar() {
    var sidebar = document.getElementById('connection-sidebar');
    var overlay = document.getElementById('connection-sidebar-overlay');
    if (sidebar) sidebar.classList.remove('open');
    if (overlay) overlay.classList.remove('show');
    document.body.style.overflow = '';
  }

  function showConnectionUsersList() {
    var usersList = document.getElementById('connection-users-list');
    var chatView = document.getElementById('connection-chat-view');
    var title = document.getElementById('connection-sidebar-title');
    if (usersList) usersList.classList.remove('d-none');
    if (chatView) chatView.classList.add('d-none');
    if (title) title.textContent = 'Connection';
  }

  function showConnectionChat(peerId, peerName) {
    var usersList = document.getElementById('connection-users-list');
    var chatView = document.getElementById('connection-chat-view');
    var peerNameEl = document.getElementById('chat-peer-name');
    if (usersList) usersList.classList.add('d-none');
    if (chatView) chatView.classList.remove('d-none');
    if (peerNameEl) peerNameEl.textContent = peerName || peerId;
    window.connectionCurrentPeer = { id: peerId, name: peerName };
    renderChatMessages(peerId);
    initFirestoreListener(peerId);
  }

  function getChatId(peerId) {
    var p = getUserProfile();
    var myId = (p && p.nickname) ? p.nickname.trim().toLowerCase().replace(/\s+/g, '_') : 'anon';
    var ids = [myId, peerId].sort();
    return 'chat_' + ids.join('_');
  }

  var CHAT_STORAGE_PREFIX = 'connection_chat_';

  function getStoredMessages(chatId) {
    try {
      var raw = localStorage.getItem(CHAT_STORAGE_PREFIX + chatId);
      return raw ? JSON.parse(raw) : [];
    } catch { return []; }
  }

  function saveStoredMessages(chatId, messages) {
    localStorage.setItem(CHAT_STORAGE_PREFIX + chatId, JSON.stringify(messages));
  }

  function addStoredMessage(chatId, msg) {
    var msgs = getStoredMessages(chatId);
    msgs.push(msg);
    saveStoredMessages(chatId, msgs);
  }

  function escapeHtml(s) {
    var div = document.createElement('div');
    div.textContent = s;
    return div.innerHTML;
  }

  function renderChatMessages(peerId) {
    var container = document.getElementById('chat-messages');
    if (!container) return;
    var chatId = getChatId(peerId);
    var msgs = getStoredMessages(chatId);
    var p = getUserProfile();
    var myName = (p && p.nickname) ? p.nickname.trim() : 'You';

    container.innerHTML = '';
    msgs.forEach(function (m) {
      var div = document.createElement('div');
      div.className = 'msg-bubble ' + (m.sender === 'me' ? 'sent' : 'received');
      var text = escapeHtml(m.text || '');
      if (m.time) {
        var t = new Date(m.time);
        var timeStr = t.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        text += '<div class="msg-time">' + escapeHtml(timeStr) + '</div>';
      }
      div.innerHTML = text;
      container.appendChild(div);
    });
    container.scrollTop = container.scrollHeight;
  }

  var firestoreUnsubscribe = null;

  function initFirebase() {
    if (typeof firebase === 'undefined' || typeof firebaseConfig === 'undefined') return false;
    var config = firebaseConfig;
    if (!config.apiKey || config.apiKey === 'YOUR_API_KEY') return false;
    try {
      if (!firebase.apps.length) firebase.initializeApp(config);
      return true;
    } catch (e) { return false; }
  }

  function initFirestoreListener(peerId) {
    if (firestoreUnsubscribe) firestoreUnsubscribe();
    firestoreUnsubscribe = null;
    if (!initFirebase()) return;

    try {
      var db = firebase.firestore();
      var chatId = getChatId(peerId);
      var chatRef = db.collection('connection_chats').doc(chatId);
      var myName = (getUserProfile() && getUserProfile().nickname) ? getUserProfile().nickname.trim() : 'me';

      firestoreUnsubscribe = chatRef.collection('messages').orderBy('timestamp', 'asc').onSnapshot(function (snapshot) {
        var msgs = [];
        snapshot.forEach(function (doc) {
          var d = doc.data();
          var senderId = d.senderId || '';
          msgs.push({
            text: d.text || '',
            sender: senderId === myName ? 'me' : 'peer',
            time: d.timestamp && d.timestamp.toMillis ? d.timestamp.toMillis() : Date.now()
          });
        });
        saveStoredMessages(getChatId(peerId), msgs);
        renderChatMessages(peerId);
      });
    } catch (err) { console.warn('Firestore listener error:', err); }
  }

  function sendChatMessage(peerId, text) {
    var p = getUserProfile();
    var myName = (p && p.nickname) ? p.nickname.trim() : 'Anonymous';
    var chatId = getChatId(peerId);
    var msg = {
      text: text,
      sender: 'me',
      time: Date.now()
    };
    addStoredMessage(chatId, msg);
    renderChatMessages(peerId);

    if (initFirebase()) {
      try {
        var db = firebase.firestore();
        var chatRef = db.collection('connection_chats').doc(chatId);
        chatRef.collection('messages').add({
          text: text,
          senderId: myName,
          timestamp: firebase.firestore.FieldValue.serverTimestamp()
        });
      } catch (err) { console.warn('Firestore send error:', err); }
    }
  }

  function initConnectionSidebar() {
    var closeBtn = document.getElementById('connection-sidebar-close');
    var overlay = document.getElementById('connection-sidebar-overlay');
    var backBtn = document.getElementById('chat-back-btn');
    var sendForm = document.getElementById('chat-send-form');
    var chatInput = document.getElementById('chat-input');

    if (closeBtn) closeBtn.addEventListener('click', function () {
      closeConnectionSidebar();
      if (firestoreUnsubscribe) { firestoreUnsubscribe(); firestoreUnsubscribe = null; }
    });
    if (overlay) overlay.addEventListener('click', function () {
      closeConnectionSidebar();
      if (firestoreUnsubscribe) { firestoreUnsubscribe(); firestoreUnsubscribe = null; }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && document.getElementById('connection-sidebar').classList.contains('open')) {
        closeConnectionSidebar();
        if (firestoreUnsubscribe) { firestoreUnsubscribe(); firestoreUnsubscribe = null; }
      }
    });

    if (backBtn) backBtn.addEventListener('click', function () {
      showConnectionUsersList();
      if (firestoreUnsubscribe) { firestoreUnsubscribe(); firestoreUnsubscribe = null; }
    });

    document.querySelectorAll('.user-item').forEach(function (el) {
      el.addEventListener('click', function () {
        var peerId = el.dataset.userId;
        var peerName = el.dataset.userName;
        showConnectionChat(peerId, peerName);
      });
    });

    if (sendForm) sendForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var peer = window.connectionCurrentPeer;
      if (!peer || !chatInput) return;
      var text = chatInput.value.trim();
      if (!text) return;
      sendChatMessage(peer.id, text);
      chatInput.value = '';
    });
  }

  var COMMUNICATION_TIPS = {
    group_discussions_starting_conversations: [
      'Prepare one point to share before the meeting and say it first.',
      'Ask one open-ended question to the group: "What do you all think about…?"',
      'Arrive early and chat with one person before everyone arrives.'
    ],
    group_discussions_keeping_conversations_going: [
      'Paraphrase what the last person said before adding your thought.',
      'Ask the quietest person: "What\'s your take on this?"',
      'Use "That makes me think of…" to build on others\' ideas.'
    ],
    group_discussions_expressing_opinions: [
      'Start with "I think…" or "In my experience…" to own your view.',
      'Prepare one point to share and say it within the first 10 minutes.',
      'Agree with something first, then add: "I\'d also add that…"'
    ],
    meeting_new_people_starting_conversations: [
      'Ask one open-ended question to start: "What brought you here today?"',
      'Make eye contact, smile, and say their name when you greet them.',
      'Comment on something in the environment: "This place is busy today."'
    ],
    meeting_new_people_keeping_conversations_going: [
      'Paraphrase what they said and ask a follow-up: "So you\'re saying…?"',
      'Ask "What else?" or "Tell me more about that."',
      'Share one brief story, then hand back: "What about you?"'
    ],
    meeting_new_people_expressing_opinions: [
      'Share one small opinion: "I find that…" or "I prefer…"',
      'Agree or disagree briefly, then ask: "What\'s your view?"',
      'Say "I\'ve been thinking…" before sharing your take.'
    ],
    talking_with_friends_starting_conversations: [
      'Ask one open-ended question to start the conversation.',
      'Reference something they mentioned before: "Last time you said…"',
      'Share one thing you noticed, then ask: "What do you think?"'
    ],
    talking_with_friends_keeping_conversations_going: [
      'Paraphrase what the other person said to keep the conversation flowing.',
      'Ask "What happened next?" or "How did that turn out?"',
      'Share something similar, then ask: "Ever had that happen?"'
    ],
    talking_with_friends_expressing_opinions: [
      'Say "I feel differently about that" and share one reason.',
      'Use "For me…" or "In my view…" before your opinion.',
      'Ask: "Can I share a different perspective?" then share one point.'
    ]
  };

  var MENTAL_WELLBEING_RESULTS = {
    okay: {
      min: 0, max: 6,
      status: 'You seem to be doing fairly well today.',
      alertClass: 'alert-success',
      suggestions: [
        'Keep your routine consistent',
        'Do one small thing you enjoy',
        'Check in again tomorrow'
      ]
    },
    mild: {
      min: 7, max: 12,
      status: 'You might be feeling a bit stretched.',
      alertClass: 'alert-info',
      suggestions: [
        'Take a 5-minute break',
        'Go for a short walk',
        'Message someone you trust'
      ]
    },
    moderate: {
      min: 13, max: 18,
      status: "You're carrying some mental load.",
      alertClass: 'alert-warning',
      suggestions: [
        "Write down what's bothering you",
        'Try a 2-minute breathing exercise',
        'Reduce one non-essential task today'
      ]
    },
    high: {
      min: 19, max: 24,
      status: 'Today seems heavy for you.',
      alertClass: 'alert-warning',
      suggestions: [
        'Pause and do one grounding exercise',
        'Reach out to a friend or family member',
        'If this feeling continues, consider talking to a counselor'
      ]
    }
  };

  function getMentalWellbeingScore() {
    var form = document.getElementById('mental-wellbeing-form');
    if (!form) return null;
    var total = 0;
    for (var i = 1; i <= 8; i++) {
      var radio = form.querySelector('input[name="q' + i + '"]:checked');
      if (!radio) return null;
      var val = parseInt(radio.value, 10);
      if (i === 8) val = 3 - val;
      total += val;
    }
    return total;
  }

  function getMentalWellbeingResult(score) {
    if (score <= 6) return MENTAL_WELLBEING_RESULTS.okay;
    if (score <= 12) return MENTAL_WELLBEING_RESULTS.mild;
    if (score <= 18) return MENTAL_WELLBEING_RESULTS.moderate;
    return MENTAL_WELLBEING_RESULTS.high;
  }

  function showMentalWellbeingSection() {
    var contentEl = document.getElementById('mental-wellbeing-content');
    var formView = document.getElementById('mental-wellbeing-form-view');
    var resultsView = document.getElementById('mental-wellbeing-results-view');
    if (!contentEl) return;
    contentEl.classList.remove('d-none');
    if (formView) formView.classList.remove('d-none');
    if (resultsView) resultsView.classList.add('d-none');
  }

  function initMentalWellbeingSection() {
    var form = document.getElementById('mental-wellbeing-form');
    var tryAgainBtn = document.getElementById('mental-wellbeing-try-again-btn');
    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var score = getMentalWellbeingScore();
        if (score === null) {
          var firstUnanswered = document.querySelector('#mental-wellbeing-form input[type="radio"]:not(:checked)');
          if (firstUnanswered) firstUnanswered.closest('.mb-4').scrollIntoView({ behavior: 'smooth', block: 'center' });
          return;
        }
        var result = getMentalWellbeingResult(score);
        var statusEl = document.getElementById('mental-wellbeing-status-alert');
        var listEl = document.getElementById('mental-wellbeing-suggestions');
        if (statusEl) {
          statusEl.textContent = result.status;
          statusEl.className = 'alert mb-3 py-3 ' + result.alertClass;
        }
        if (listEl) {
          listEl.innerHTML = '';
          result.suggestions.forEach(function (s) {
            var li = document.createElement('li');
            li.textContent = s;
            li.className = 'mb-1';
            listEl.appendChild(li);
          });
        }
        document.getElementById('mental-wellbeing-form-view').classList.add('d-none');
        document.getElementById('mental-wellbeing-results-view').classList.remove('d-none');
      });
    }
    if (tryAgainBtn) {
      tryAgainBtn.addEventListener('click', function () {
        document.getElementById('mental-wellbeing-results-view').classList.add('d-none');
        document.getElementById('mental-wellbeing-form-view').classList.remove('d-none');
        var formEl = document.getElementById('mental-wellbeing-form');
        if (formEl) formEl.reset();
      });
    }
  }

  var COMMUNICATION_STORAGE_KEY = 'communicationFocus';

  function saveCommunicationFocus(struggle, hardest) {
    var data = {
      struggle: struggle,
      hardest: hardest,
      date: getTodayKey()
    };
    localStorage.setItem(COMMUNICATION_STORAGE_KEY, JSON.stringify(data));
  }

  function getCommunicationTipsKey(struggle, hardest) {
    return struggle + '_' + hardest;
  }

  function showCommunicationSection() {
    var contentEl = document.getElementById('communication-content');
    var formView = document.getElementById('communication-form-view');
    var resultsView = document.getElementById('communication-results-view');
    if (!contentEl) return;
    contentEl.classList.remove('d-none');
    var saved = null;
    try {
      var raw = localStorage.getItem(COMMUNICATION_STORAGE_KEY);
      saved = raw ? JSON.parse(raw) : null;
    } catch (e) {}
    if (saved && saved.date === getTodayKey()) {
      if (formView) formView.classList.add('d-none');
      if (resultsView) {
        resultsView.classList.remove('d-none');
        renderCommunicationTips(saved.struggle, saved.hardest);
      }
    } else {
      if (formView) formView.classList.remove('d-none');
      if (resultsView) resultsView.classList.add('d-none');
    }
  }

  function renderCommunicationTips(struggle, hardest) {
    var listEl = document.getElementById('communication-tips-list');
    if (!listEl) return;
    var key = getCommunicationTipsKey(struggle, hardest);
    var tips = COMMUNICATION_TIPS[key] || [
      'Ask one open-ended question to start the conversation.',
      'Prepare one point to share before a group meeting.',
      'Paraphrase what the other person said to keep the conversation flowing.'
    ];
    listEl.innerHTML = '';
    tips.forEach(function (tip, i) {
      var div = document.createElement('div');
      div.className = 'card mb-2 border-0 bg-light';
      div.innerHTML = '<div class="card-body py-2 px-3"><span class="badge bg-primary me-2">' + (i + 1) + '</span>' + tip + '</div>';
      listEl.appendChild(div);
    });
  }

  function initCommunicationSection() {
    var form = document.getElementById('communication-form');
    var tryAgainBtn = document.getElementById('communication-try-again-btn');
    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var struggle = form.querySelector('input[name="struggle"]:checked');
        var hardest = form.querySelector('input[name="hardest"]:checked');
        if (!struggle || !hardest) return;
        var s = struggle.value;
        var h = hardest.value;
        saveCommunicationFocus(s, h);
        document.getElementById('communication-form-view').classList.add('d-none');
        document.getElementById('communication-results-view').classList.remove('d-none');
        renderCommunicationTips(s, h);
      });
    }
    if (tryAgainBtn) {
      tryAgainBtn.addEventListener('click', function () {
        var resultsView = document.getElementById('communication-results-view');
        var formView = document.getElementById('communication-form-view');
        if (resultsView) resultsView.classList.add('d-none');
        if (formView) formView.classList.remove('d-none');
        var formEl = document.getElementById('communication-form');
        if (formEl) formEl.reset();
      });
    }
  }

  function initFocusAreaButtons() {
    var allContentIds = ['connection-content', 'communication-content', 'mental-wellbeing-content'];
    var buttons = [
      { id: 'btn-connection', label: 'Connection', contentId: 'connection-content' },
      { id: 'btn-communication', label: 'Communication', contentId: 'communication-content' },
      { id: 'btn-mental-wellbeing', label: 'Mental Wellbeing', contentId: 'mental-wellbeing-content' }
    ];
    buttons.forEach(function (opt) {
      var btn = document.getElementById(opt.id);
      if (!btn) return;
      btn.addEventListener('click', function () {
        if (opt.id === 'btn-connection') {
          showConnectionUsersList();
          openConnectionSidebar();
          return;
        }
        if (opt.id === 'btn-communication') {
          allContentIds.forEach(function (cid) {
            var el = document.getElementById(cid);
            if (el && cid !== 'communication-content') {
              el.classList.add('d-none');
              if (cid !== 'mental-wellbeing-content') el.innerHTML = '';
            }
          });
          showCommunicationSection();
          return;
        }
        if (opt.id === 'btn-mental-wellbeing') {
          allContentIds.forEach(function (cid) {
            var el = document.getElementById(cid);
            if (el && cid !== 'mental-wellbeing-content') el.classList.add('d-none');
          });
          showMentalWellbeingSection();
          return;
        }
        allContentIds.forEach(function (cid) {
          var el = document.getElementById(cid);
          if (el) {
            el.classList.add('d-none');
            if (cid !== 'communication-content') el.innerHTML = '';
          }
        });
        var contentEl = document.getElementById(opt.contentId);
        var msg = document.createElement('div');
        msg.className = 'alert alert-info';
        msg.textContent = 'You selected ' + opt.label + '. Content coming soon.';
        if (contentEl) {
          contentEl.appendChild(msg);
          contentEl.classList.remove('d-none');
        }
      });
      btn.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          btn.click();
        }
      });
    });
  }

  function updateWelcomeDisplay() {
    const nicknameEl = document.getElementById('welcome-nickname');
    const countEl = document.getElementById('checkin-count');
    const p = getUserProfile();
    if (nicknameEl) {
      nicknameEl.textContent = p && p.nickname ? ', ' + p.nickname.trim() : '';
    }
    if (countEl) {
      const count = getCheckinCount();
      countEl.textContent = count === 0 ? '' : count + ' day' + (count !== 1 ? 's' : '') + ' checked in';
    }
  }

  function showNicknameModal() {
    const modal = new bootstrap.Modal(document.getElementById('nickname-modal'), { backdrop: 'static', keyboard: false });
    modal.show();
  }

  function initNicknameModal() {
    const form = document.getElementById('nickname-form');
    const input = document.getElementById('nickname-input');
    if (!form || !input) return;

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      const nickname = input.value.trim();
      if (!nickname) return;

      const p = getUserProfile() || { checkinDates: [] };
      p.nickname = nickname;
      if (!p.checkinDates) p.checkinDates = [];
      saveUserProfile(p);

      const modalEl = document.getElementById('nickname-modal');
      bootstrap.Modal.getInstance(modalEl).hide();
      updateWelcomeDisplay();
    });
  }

  function initResetButton() {
    const btn = document.getElementById('reset-profile-btn');
    if (btn) btn.addEventListener('click', resetProfile);
  }

  function init() {
    initDateDisplay();
    initNicknameModal();
    initResetButton();
    initConnectionSidebar();
    initCommunicationSection();
    initMentalWellbeingSection();
    initFocusAreaButtons();

    if (!hasNickname()) {
      showNicknameModal();
    }

    if (isCheckedInToday()) {
      addCheckinDate(getTodayKey());
      const stored = getStoredCheckin();
      showCheckedInState("You've already checked in for today.", stored ? stored.mood : null);
    } else {
      showFormState();
      const form = document.getElementById('mood-form');
      if (form) {
        form.addEventListener('submit', handleSubmit);
      }
    }

    if (hasNickname()) updateWelcomeDisplay();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();