/* Xcelerate Hub — comments & mentions UI.
   Plain browser JS, no build step, talking to the same-origin Express API. */

(function () {
  'use strict';

  var QUICK_USERS = [11, 12, 13, 14];

  var state = {
    userId: 11,
    posts: [],
    postId: null,
    comments: [],
    feed: [],
    tab: 'all',
    query: '',
    onlyMentions: false,
    pendingMentions: [],
  };

  var el = {
    railButtons: Array.prototype.slice.call(document.querySelectorAll('.rail-btn[data-section]')),
    railRefresh: document.getElementById('rail-refresh'),
    railAvatarLabel: document.getElementById('rail-avatar-label'),

    refreshPosts: document.getElementById('refresh-posts'),
    search: document.getElementById('search'),
    tabs: Array.prototype.slice.call(document.querySelectorAll('.tab')),
    tabCount: document.getElementById('tab-count'),
    convList: document.getElementById('conv-list'),
    paneEmpty: document.getElementById('pane-empty'),
    paneFootCount: document.getElementById('pane-foot-count'),

    chatTitle: document.getElementById('chat-title'),
    chatSub: document.getElementById('chat-sub'),
    chatAvatar: document.getElementById('chat-avatar'),
    filterMentions: document.getElementById('filter-mentions'),
    actingAvatar: document.getElementById('acting-avatar'),
    userSelect: document.getElementById('user-select'),
    pinnedText: document.getElementById('pinned-text'),

    messages: document.getElementById('messages'),
    msgList: document.getElementById('msg-list'),
    threadEmpty: document.getElementById('thread-empty'),

    detailsBody: document.getElementById('details-body'),

    form: document.getElementById('comment-form'),
    mentionTray: document.getElementById('mention-tray'),
    mentionToggle: document.getElementById('mention-toggle'),
    mentionChips: document.getElementById('mention-chips'),
    mentionInput: document.getElementById('mention-input'),
    quickMentions: document.getElementById('quick-mentions'),
    text: document.getElementById('comment-text'),
    sendBtn: document.getElementById('send-btn'),
    emojiBtn: document.getElementById('emoji-btn'),
    composerError: document.getElementById('composer-error'),
    hintUser: document.getElementById('hint-user'),

    toast: document.getElementById('toast'),
  };

  /* ------------------------------ utilities ---------------------------- */

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function withMentionTokens(escapedText) {
    return escapedText.replace(/@([A-Za-z0-9_.-]+)/g, '<span class="mention-token">@$1</span>');
  }

  function avatarClass(id) {
    return 'av-' + (Number(id) % 6);
  }

  function plural(n, word) {
    return n + ' ' + word + (n === 1 ? '' : 's');
  }

  function toDate(value) {
    if (!value) return null;
    var date = new Date(String(value).replace(' ', 'T') + 'Z');
    return isNaN(date.getTime()) ? null : date;
  }

  function timeOf(value) {
    var date = toDate(value);
    return date ? date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
  }

  function shortDate(value) {
    var date = toDate(value);
    if (!date) return '';
    return date.toDateString() === new Date().toDateString()
      ? 'Today'
      : date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  }

  function fullDate(value) {
    var date = toDate(value);
    return date ? date.toLocaleString() : '';
  }

  function dayKey(value) {
    var date = toDate(value);
    return date ? date.toDateString() : 'unknown';
  }

  var toastTimer = null;
  function toast(message, kind) {
    el.toast.textContent = message;
    el.toast.className = 'toast show ' + (kind || '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.toast.className = 'toast ' + (kind || ''); }, 3200);
  }

  function statusLabel(status) {
    var names = {
      200: 'OK', 201: 'Created', 400: 'Bad Request',
      403: 'Forbidden', 404: 'Not Found', 409: 'Conflict', 500: 'Server Error',
    };
    return status + ' ' + (names[status] || '');
  }

  /* --------------------------------- API ------------------------------- */

  function api(path, options) {
    options = options || {};
    var init = { method: options.method || 'GET', headers: {} };
    if (options.body !== undefined) {
      init.headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(options.body);
    }
    return fetch(path, init).then(function (res) {
      return res.text().then(function (text) {
        var data = null;
        if (text) {
          try { data = JSON.parse(text); } catch (err) { data = text; }
        }
        if (!res.ok) {
          var error = new Error((data && data.error) || statusLabel(res.status));
          error.status = res.status;
          throw error;
        }
        return data;
      });
    });
  }

  function report(err, fallback) {
    toast((err && err.status ? statusLabel(err.status) + ' — ' : '') + (err && err.message ? err.message : fallback), 'err');
  }

  /* ------------------------------- side list --------------------------- */

  function currentPost() {
    for (var i = 0; i < state.posts.length; i += 1) {
      if (state.posts[i].id === state.postId) return state.posts[i];
    }
    return null;
  }

  function convItem(options) {
    var li = document.createElement('li');
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'conv' + (options.active ? ' active' : '');
    if (options.postId !== undefined) btn.setAttribute('data-post-id', String(options.postId));

    btn.innerHTML =
      '<span class="conv-avatar ' + options.avatarClass + '">' + escapeHtml(options.avatar) + '</span>' +
      '<span class="conv-main">' +
        '<span class="conv-name">' + escapeHtml(options.name) + '</span>' +
        '<span class="conv-preview">' + escapeHtml(options.preview) + '</span>' +
      '</span>' +
      '<span class="conv-side">' +
        '<span class="conv-time">' + escapeHtml(options.time || '') + '</span>' +
        (options.badge ? '<span class="conv-badge">' + escapeHtml(options.badge) + '</span>' : '') +
      '</span>';

    btn.addEventListener('click', options.onClick);
    li.appendChild(btn);
    return li;
  }

  function renderList() {
    el.convList.innerHTML = '';
    var query = state.query.trim().toLowerCase();

    if (state.tab === 'mentions') {
      var feed = state.feed.filter(function (item) {
        if (!query) return true;
        return (item.text + ' ' + item.postText + ' User ' + item.authorId).toLowerCase().indexOf(query) !== -1;
      });

      el.paneEmpty.hidden = feed.length > 0;
      el.paneEmpty.textContent = state.feed.length
        ? 'No mentions match “' + state.query + '”.'
        : 'No one has mentioned User ' + state.userId + ' yet. Mention someone with the @ button.';

      feed.forEach(function (item) {
        el.convList.appendChild(
          convItem({
            avatarClass: avatarClass(item.authorId),
            avatar: 'U' + item.authorId,
            name: 'User ' + item.authorId + ' mentioned you',
            preview: item.text,
            time: shortDate(item.createdAt),
            onClick: function () {
              setTab('all');
              selectPost(item.postId);
            },
          })
        );
      });
      return;
    }

    var posts = state.posts.filter(function (post) {
      if (!query) return true;
      return post.text.toLowerCase().indexOf(query) !== -1 || String(post.id).indexOf(query) !== -1;
    });

    el.paneEmpty.hidden = posts.length > 0;
    el.paneEmpty.textContent = state.posts.length
      ? 'No posts match “' + state.query + '”.'
      : 'No posts yet.';

    posts.forEach(function (post) {
      el.convList.appendChild(
        convItem({
          avatarClass: 'av-p',
          avatar: 'P' + post.id,
          name: 'Post #' + post.id,
          preview: post.text,
          time: post.createdAt ? shortDate(post.createdAt) : '',
          badge: post.commentCount || '',
          active: post.id === state.postId,
          onClick: function () { selectPost(post.id); },
        })
      );
    });
  }

  function loadPosts() {
    return api('/posts')
      .then(function (posts) {
        state.posts = posts;
        if (state.postId === null && posts.length) state.postId = posts[0].id;
        el.paneFootCount.textContent = String(posts.length);
        renderList();
        renderChatHead();
      })
      .catch(function (err) { report(err, 'Could not load posts'); });
  }

  /* --------------------------------- chat ------------------------------ */

  function renderChatHead() {
    var post = currentPost();

    el.railAvatarLabel.textContent = 'U' + state.userId;
    el.actingAvatar.textContent = 'U' + state.userId;
    el.hintUser.textContent = 'User ' + state.userId;

    if (!post) {
      el.chatTitle.textContent = 'Select a post';
      el.chatSub.innerHTML = '<span class="status-dot"></span>Comments &amp; mentions';
      el.chatAvatar.textContent = 'XH';
      el.chatAvatar.className = 'chat-avatar av-p';
      el.pinnedText.textContent = 'Pick a post to read its thread.';
      return;
    }

    el.chatTitle.textContent = post.text;
    el.chatAvatar.textContent = 'P' + post.id;
    el.chatAvatar.className = 'chat-avatar av-p';

    var mentions = state.comments.filter(function (c) {
      return (c.mentions || []).indexOf(state.userId) !== -1;
    }).length;

    el.chatSub.innerHTML =
      '<span class="status-dot"></span>' +
      plural(post.commentCount || state.comments.length, 'comment') +
      (mentions ? ' · ' + plural(mentions, 'mention') + ' of you' : '') +
      (state.onlyMentions ? ' · filtered' : '');

    el.pinnedText.textContent =
      'Acting as User ' + state.userId +
      ' — switch with the avatar menu to test the 403 “not your comment” rule.';
  }

  function bubble(comment, grouped) {
    var mine = comment.authorId === state.userId;
    var li = document.createElement('li');
    li.className = 'msg' + (mine ? ' mine' : '') + (grouped ? ' grouped' : '');

    var tags = (comment.mentions || [])
      .map(function (id) { return '<span class="tag">@ User ' + id + '</span>'; })
      .join('');

    li.innerHTML =
      '<span class="msg-avatar ' + avatarClass(comment.authorId) + '">U' + comment.authorId + '</span>' +
      '<div class="bubble">' +
        (mine ? '<button type="button" class="msg-delete" data-delete-id="' + comment.id + '" title="Delete comment">' +
          '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16" /><path d="M9 7V4h6v3" /><path d="M6 7l1 13h10l1-13" /></svg>' +
        '</button>' : '') +
        '<div class="msg-name">User ' + comment.authorId +
          (mine ? '<span class="msg-you">you</span>' : '') +
        '</div>' +
        '<p class="msg-text">' + withMentionTokens(escapeHtml(comment.text)) + '</p>' +
        (tags ? '<div class="msg-tags">' + tags + '</div>' : '') +
        '<div class="msg-foot"><span class="msg-id">#' + comment.id + '</span><span title="' +
          escapeHtml(fullDate(comment.createdAt)) + '">' + escapeHtml(timeOf(comment.createdAt)) + '</span></div>' +
      '</div>';

    return li;
  }

  function renderMessages() {
    el.msgList.innerHTML = '';

    if (state.postId === null) {
      el.threadEmpty.hidden = false;
      el.threadEmpty.textContent = 'Pick a post on the left to see the conversation.';
      return;
    }

    if (state.comments.length === 0) {
      el.threadEmpty.hidden = false;
      el.threadEmpty.textContent = state.onlyMentions
        ? 'No comments on this post mention User ' + state.userId + ' yet.'
        : 'No comments yet. Say hello to start the thread.';
      return;
    }

    el.threadEmpty.hidden = true;

    var lastDay = null;
    var prev = null;

    state.comments.forEach(function (comment) {
      var key = dayKey(comment.createdAt);
      if (key !== lastDay) {
        var pill = document.createElement('li');
        pill.className = 'system-pill';
        pill.textContent = shortDate(comment.createdAt) || 'Earlier';
        el.msgList.appendChild(pill);
        lastDay = key;
        prev = null;
      }
      var grouped = Boolean(prev) && prev.authorId === comment.authorId && dayKey(prev.createdAt) === key;
      el.msgList.appendChild(bubble(comment, grouped));
      prev = comment;
    });

    el.messages.scrollTop = el.messages.scrollHeight;
  }

  function loadComments() {
    if (state.postId === null) {
      state.comments = [];
      renderMessages();
      renderChatHead();
      renderDetails();
      return Promise.resolve();
    }

    var path = state.onlyMentions
      ? '/posts/' + state.postId + '/comments/mentions?userId=' + encodeURIComponent(state.userId)
      : '/posts/' + state.postId + '/comments';

    return api(path)
      .then(function (comments) { state.comments = comments; })
      .catch(function (err) {
        state.comments = [];
        report(err, 'Could not load comments');
      })
      .then(function () {
        renderMessages();
        renderChatHead();
        renderDetails();
      });
  }

  function selectPost(postId) {
    state.postId = postId;
    state.onlyMentions = false;
    el.filterMentions.checked = false;
    el.composerError.hidden = true;
    renderList();
    renderMessages();
    renderDetails();
    loadComments().then(renderList);
  }

  /* -------------------------------- details ---------------------------- */

  function renderDetails() {
    var post = currentPost();

    if (!post) {
      el.detailsBody.innerHTML =
        '<p class="d-note">Select a post to see its participants, mentions and API endpoint.</p>';
      return;
    }

    var comments = state.comments;
    var participants = [];
    var byAuthor = {};

    comments.forEach(function (comment) {
      if (!byAuthor[comment.authorId]) {
        byAuthor[comment.authorId] = { id: comment.authorId, count: 0 };
        participants.push(byAuthor[comment.authorId]);
      }
      byAuthor[comment.authorId].count += 1;
    });
    participants.sort(function (a, b) { return b.count - a.count || a.id - b.id; });

    var mentionCounts = {};
    comments.forEach(function (comment) {
      (comment.mentions || []).forEach(function (id) {
        mentionCounts[id] = (mentionCounts[id] || 0) + 1;
      });
    });
    var mentionIds = Object.keys(mentionCounts).sort(function (a, b) { return Number(a) - Number(b); });

    var participantHtml = participants.length
      ? participants.map(function (person) {
          return '<div class="d-person">' +
            '<span class="d-person-avatar ' + avatarClass(person.id) + '">U' + person.id + '</span>' +
            '<span>' +
              '<span class="d-person-name">User ' + person.id + '</span><br>' +
              '<span class="d-person-meta">' + plural(person.count, 'comment') + '</span>' +
            '</span>' +
            (person.id === state.userId ? '<span class="d-person-you">you</span>' : '') +
          '</div>';
        }).join('')
      : '<p class="d-note">No comments on this post yet.</p>';

    var mentionHtml = mentionIds.length
      ? mentionIds.map(function (id) {
          return '<span class="tag">@ User ' + id + ' · ' + plural(mentionCounts[id], 'comment') + '</span>';
        }).join('')
      : '<p class="d-note">Nobody has been mentioned in this thread.</p>';

    el.detailsBody.innerHTML =
      '<section class="d-card">' +
        '<div class="d-post-head">' +
          '<span class="d-post-avatar">P' + post.id + '</span>' +
          '<span>' +
            '<span class="d-post-title">Post #' + post.id + '</span><br>' +
            '<span class="d-post-sub">' + escapeHtml(shortDate(post.createdAt)) + '</span>' +
          '</span>' +
        '</div>' +
        '<p class="d-post-text">' + escapeHtml(post.text) + '</p>' +
      '</section>' +

      '<div class="d-stats">' +
        '<div class="d-stat"><span class="d-stat-value">' + (post.commentCount || comments.length) + '</span>' +
          '<span class="d-stat-label">Comments</span></div>' +
        '<div class="d-stat"><span class="d-stat-value">' + mentionIds.length + '</span>' +
          '<span class="d-stat-label">Mentioned</span></div>' +
        '<div class="d-stat"><span class="d-stat-value">' + participants.length + '</span>' +
          '<span class="d-stat-label">People</span></div>' +
      '</div>' +

      '<section><div class="d-label">Participants</div><div class="d-people">' + participantHtml + '</div></section>' +

      '<section><div class="d-label">Mentioned in this thread</div><div class="d-tags">' + mentionHtml + '</div></section>' +

      '<section>' +
        '<div class="d-label">Endpoint</div>' +
        '<div class="d-endpoint">' +
          '<span class="d-method">GET</span>' +
          '<code>/posts/' + post.id + '/comments</code>' +
          '<button type="button" class="d-copy" data-copy="/posts/' + post.id + '/comments">copy</button>' +
        '</div>' +
      '</section>' +

      '<p class="d-note">Comments are stored in SQLite. Deleting is restricted to the comment author — ' +
        'switch the acting user to see the API answer 403.</p>';
  }

  /* --------------------------------- feed ------------------------------ */

  function loadFeed() {
    return api('/users/' + encodeURIComponent(state.userId) + '/mentions')
      .then(function (feed) {
        state.feed = feed;
        el.tabCount.textContent = String(feed.length);
        renderList();
        renderChatHead();
      })
      .catch(function (err) { report(err, 'Could not load mentions'); });
  }

  /* ------------------------------- composer ---------------------------- */

  function renderMentionTray() {
    el.mentionChips.innerHTML = '';

    state.pendingMentions.forEach(function (id) {
      var chip = document.createElement('span');
      chip.className = 'chip';
      chip.innerHTML = 'User ' + id + '<button type="button" aria-label="Remove mention of user ' + id + '">✕</button>';
      chip.querySelector('button').addEventListener('click', function () {
        state.pendingMentions = state.pendingMentions.filter(function (x) { return x !== id; });
        renderMentionTray();
      });
      el.mentionChips.appendChild(chip);
    });

    el.quickMentions.innerHTML = '';
    QUICK_USERS.forEach(function (id) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'quick-btn';
      btn.textContent = '+ User ' + id;
      btn.disabled = state.pendingMentions.indexOf(id) !== -1;
      btn.addEventListener('click', function () { addMention(id); });
      el.quickMentions.appendChild(btn);
    });
  }

  function addMention(id) {
    if (state.pendingMentions.indexOf(id) === -1) state.pendingMentions.push(id);
    renderMentionTray();
    el.composerError.hidden = true;
  }

  function commitMentionInput() {
    var raw = el.mentionInput.value.trim().replace(/^,+|,+$/g, '');
    if (!raw) return;
    if (!/^\d+$/.test(raw) || Number(raw) <= 0) {
      el.composerError.textContent = '400 Bad Request — a mention must be a positive numeric user id.';
      el.composerError.hidden = false;
      return;
    }
    addMention(Number(raw));
    el.mentionInput.value = '';
  }

  function autoGrow() {
    el.text.style.height = 'auto';
    el.text.style.height = Math.min(el.text.scrollHeight, 132) + 'px';
    el.sendBtn.disabled = el.text.value.trim().length === 0 || state.postId === null;
  }

  function submitComment() {
    var text = el.text.value.trim();
    if (!text) return;
    if (state.postId === null) {
      el.composerError.textContent = 'Pick a post before sending a comment.';
      el.composerError.hidden = false;
      return;
    }

    el.sendBtn.disabled = true;
    el.composerError.hidden = true;

    api('/posts/' + state.postId + '/comments', {
      method: 'POST',
      body: { authorId: state.userId, text: text, mentions: state.pendingMentions },
    })
      .then(function (comment) {
        el.text.value = '';
        state.pendingMentions = [];
        renderMentionTray();
        autoGrow();
        el.mentionTray.hidden = true;
        el.mentionToggle.classList.remove('on');
        toast(statusLabel(201) + ' — comment #' + comment.id + ' posted', 'ok');
        return Promise.all([loadComments(), loadPosts(), loadFeed()]).then(renderDetails);
      })
      .catch(function (err) {
        el.composerError.textContent = (err.status ? statusLabel(err.status) + ' — ' : '') + err.message;
        el.composerError.hidden = false;
      })
      .then(function () { el.sendBtn.disabled = !el.text.value.trim(); });
  }

  function deleteComment(id) {
    api('/comments/' + id, { method: 'DELETE', body: { requesterId: state.userId } })
      .then(function () {
        toast(statusLabel(200) + ' — comment #' + id + ' deleted', 'ok');
        return Promise.all([loadComments(), loadPosts(), loadFeed()]).then(renderDetails);
      })
      .catch(function (err) { report(err, 'Could not delete comment'); });
  }

  /* -------------------------------- wiring ----------------------------- */

  function setTab(tab) {
    state.tab = tab;
    el.tabs.forEach(function (button) {
      var active = button.getAttribute('data-tab') === tab;
      button.classList.toggle('active', active);
      button.setAttribute('aria-selected', String(active));
    });
    el.railButtons.forEach(function (button) {
      button.classList.toggle('active', button.getAttribute('data-section') === tab);
    });
    renderList();
  }

  el.tabs.forEach(function (button) {
    button.addEventListener('click', function () { setTab(button.getAttribute('data-tab')); });
  });

  el.railButtons.forEach(function (button) {
    button.addEventListener('click', function () { setTab(button.getAttribute('data-section')); });
  });

  el.search.addEventListener('input', function () {
    state.query = el.search.value;
    renderList();
  });

  el.refreshPosts.addEventListener('click', function () {
    el.search.value = '';
    state.query = '';
    loadPosts().then(function () {
      renderChatHead();
      toast('Reloaded', 'ok');
    });
  });

  el.railRefresh.addEventListener('click', function () {
    Promise.all([loadPosts(), loadFeed(), loadComments()]).then(function () {
      toast('Reloaded', 'ok');
    });
  });

  el.userSelect.addEventListener('change', function () {
    state.userId = Number(el.userSelect.value);
    renderChatHead();
    renderList();
    loadComments();
    loadFeed();
  });

  el.filterMentions.addEventListener('change', function () {
    state.onlyMentions = el.filterMentions.checked;
    loadComments();
  });

  el.mentionToggle.addEventListener('click', function () {
    var open = el.mentionTray.hidden;
    el.mentionTray.hidden = !open;
    el.mentionToggle.classList.toggle('on', open);
    if (open) el.mentionInput.focus();
  });

  el.emojiBtn.addEventListener('click', function () {
    var textarea = el.text;
    var start = textarea.selectionStart;
    var value = textarea.value;
    textarea.value = value.slice(0, start) + '@' + value.slice(start);
    textarea.focus();
    textarea.setSelectionRange(start + 1, start + 1);
    autoGrow();
  });

  el.mentionInput.addEventListener('keydown', function (event) {
    if (event.key === 'Enter' || event.key === ',' || event.key === ' ') {
      event.preventDefault();
      commitMentionInput();
    }
  });
  el.mentionInput.addEventListener('blur', commitMentionInput);

  el.text.addEventListener('input', autoGrow);

  el.text.addEventListener('keydown', function (event) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      submitComment();
    }
  });

  el.form.addEventListener('submit', function (event) {
    event.preventDefault();
    submitComment();
  });

  el.msgList.addEventListener('click', function (event) {
    var button = event.target.closest('[data-delete-id]');
    if (button) deleteComment(Number(button.getAttribute('data-delete-id')));
  });

  el.detailsBody.addEventListener('click', function (event) {
    var copy = event.target.closest('[data-copy]');
    if (!copy) return;
    var value = copy.getAttribute('data-copy');
    if (navigator.clipboard) {
      navigator.clipboard.writeText(value).then(function () {
        toast('Copied ' + value, 'ok');
      }, function () { toast(value); });
    } else {
      toast(value);
    }
  });

  document.addEventListener('keydown', function (event) {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      el.search.focus();
      el.search.select();
    }
  });

  /* --------------------------------- boot ------------------------------ */

  state.userId = Number(el.userSelect.value);
  renderMentionTray();
  autoGrow();
  renderDetails();

  loadPosts().then(function () {
    renderChatHead();
    return loadComments();
  });
  loadFeed();
})();
