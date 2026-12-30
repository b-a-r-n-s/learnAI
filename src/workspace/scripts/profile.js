/* Flagship Profile & Account Hub (Avatar Upload, Themes, Preferences, Cloud & Backup) */
const AVATAR_TONES = {
  mint: { label: 'Mint', bg: 'linear-gradient(135deg, rgba(183,233,201,0.24), rgba(121,203,214,0.16))', border: 'rgba(183,233,201,0.55)', fg: '#b7e9c9' },
  teal: { label: 'Teal', bg: 'linear-gradient(135deg, rgba(121,203,214,0.26), rgba(88,162,175,0.15))', border: 'rgba(121,203,214,0.55)', fg: '#79cbd6' },
  amber: { label: 'Amber', bg: 'linear-gradient(135deg, rgba(230,194,122,0.26), rgba(196,154,82,0.15))', border: 'rgba(230,194,122,0.55)', fg: '#e6c27a' },
  forest: { label: 'Forest', bg: 'linear-gradient(135deg, rgba(134,219,167,0.24), rgba(38,76,54,0.4))', border: 'rgba(134,219,167,0.5)', fg: '#86dba7' },
  slate: { label: 'Graphite', bg: 'linear-gradient(135deg, rgba(198,214,204,0.18), rgba(74,94,82,0.25))', border: 'rgba(152,171,160,0.5)', fg: '#edf3ee' }
};

function getProfilePrefs() {
  if (!metrics.profile || typeof metrics.profile !== 'object') metrics.profile = {};
  const p = metrics.profile;
  if (!AVATAR_TONES[p.tone]) p.tone = 'mint';
  if (typeof p.headline !== 'string') p.headline = '';
  if (typeof p.avatar !== 'string' || !p.avatar.startsWith('data:image/jpeg;base64,')) p.avatar = '';
  if (!['compact', 'standard', 'comfortable'].includes(p.fontSize)) p.fontSize = 'standard';
  if (typeof p.calmMotion !== 'boolean') p.calmMotion = false;
  return p;
}

function applyProfilePreferences() {
  const p = getProfilePrefs();
  const sizes = { compact: '14px', standard: '15.5px', comfortable: '17px' };
  document.documentElement.style.setProperty('--prose-size', sizes[p.fontSize] || '15.5px');
  document.body.classList.toggle('calm-motion', Boolean(p.calmMotion));
}

function renderAvatarInto(el, name, sizePx) {
  if (!el) return;
  const p = getProfilePrefs();
  const tone = AVATAR_TONES[p.tone] || AVATAR_TONES.mint;
  el.style.background = tone.bg;
  el.style.borderColor = tone.border;
  el.style.color = tone.fg;

  if (p.avatar && p.avatar.startsWith('data:image/jpeg;base64,')) {
    el.innerHTML = '<img class="avatar-img" src="' + p.avatar + '" alt="Profile picture">';
    return;
  }
  const clean = typeof name === 'string' ? name.trim() : '';
  if (clean && clean !== 'AI Engineer') {
    const parts = clean.split(/\s+/).filter(Boolean);
    const initials = (parts.length >= 2 ? parts[0][0] + parts[parts.length - 1][0] : clean.slice(0, 2)).toUpperCase();
    el.textContent = initials;
  } else {
    const iconSize = sizePx && sizePx > 40 ? 28 : 15;
    el.innerHTML = '<svg class="ui-icon" style="width:' + iconSize + 'px;height:' + iconSize + 'px" viewBox="0 0 24 24"><use href="#lai-user"></use></svg>';
  }
}

function updateHeaderProfileBadge(name) {
  const clean = typeof name === 'string' ? name.trim() : '';
  renderAvatarInto($('#memberAvatar'), clean, 26);
  const lbl = $('#memberAccountLabel');
  if (lbl) {
    if (clean && clean !== 'AI Engineer') {
      lbl.textContent = clean.split(/\s+/)[0].slice(0, 14);
    } else {
      lbl.textContent = 'Account';
    }
  }
}

function compressAvatarFile(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type || !file.type.startsWith('image/')) {
      reject(new Error('Please choose a valid image file (PNG, JPG, or WebP).'));
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      reject(new Error('Image is larger than 10 MB. Please choose a smaller photo.'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('The selected file could not be decoded as an image.'));
      img.onload = () => {
        const size = 160;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        ctx.fillStyle = '#0d1411';
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        if (dataUrl.length > 60000) {
          resolve(canvas.toDataURL('image/jpeg', 0.65));
        } else {
          resolve(dataUrl);
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function wireProfileHub() {
  const modal = $('#profileModal');
  if (!modal) return;
  applyProfilePreferences();

  function setProfileTab(tab) {
    modal.querySelectorAll('[data-prof-tab]').forEach((b) => {
      const on = b.dataset.profTab === tab;
      b.setAttribute('aria-selected', String(on));
      b.classList.toggle('active', on);
    });
    modal.querySelectorAll('[data-prof-panel]').forEach((p) => {
      p.hidden = p.dataset.profPanel !== tab;
    });
  }

  function refreshProfileModal() {
    const p = getProfilePrefs();
    const summary = collectPortfolioSummary();
    const cloudUser = window.learnAICloud && window.learnAICloud.actions && window.learnAICloud.actions.getUser
      ? window.learnAICloud.actions.getUser()
      : null;

    renderAvatarInto($('#profAvatarPreview'), summary.learnerName, 68);
    updateHeaderProfileBadge(summary.learnerName);

    const nameEl = $('#profDisplayName');
    if (nameEl) nameEl.value = summary.learnerName === 'AI Engineer' ? '' : summary.learnerName;
    const headEl = $('#profHeadline');
    if (headEl) headEl.value = p.headline || '';
    const emailEl = $('#profEmail');
    if (emailEl) emailEl.textContent = (cloudUser && cloudUser.email) || 'Signed in · Cloud workspace';
    const titleEl = $('#profHeaderName');
    if (titleEl) titleEl.textContent = summary.learnerName || 'AI Engineer';
    const subEl = $('#profHeaderSub');
    if (subEl) subEl.textContent = p.headline || ((cloudUser && cloudUser.email) || 'Self-paced AI Engineering Learner');

    const rmBtn = $('#profRemovePhoto');
    if (rmBtn) rmBtn.hidden = !p.avatar;

    modal.querySelectorAll('[data-avatar-tone]').forEach((sw) => {
      sw.setAttribute('aria-pressed', String(sw.dataset.avatarTone === p.tone));
    });

    // Stats strip
    const st = stats();
    const doneCount = st.filter(isComplete).length;
    const streakDays = typeof streaks === 'function' ? streaks().current : 0;
    const projDone = typeof projectProgressSummary === 'function' ? projectProgressSummary().completedProjects : 0;
    metricText('profStatLessons', doneCount + ' / ' + st.length);
    metricText('profStatStreak', streakDays + (streakDays === 1 ? ' day' : ' days'));
    metricText('profStatProjects', projDone + ' / 5');

    // Preferences
    const goalSel = $('#profDailyGoal');
    if (goalSel) goalSel.value = String(metrics.dailyGoal || 20);
    modal.querySelectorAll('[data-font-size]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.fontSize === p.fontSize));
    });
    const calmCb = $('#profCalmMotion');
    if (calmCb) calmCb.checked = Boolean(p.calmMotion);

    // Sync state
    const syncText = $('#memberSyncStatus') ? $('#memberSyncStatus').textContent : 'Cloud connected';
    metricText('profSyncState', syncText);
    metricText('profSyncFeedback', '');
  }

  function openProfileHub(initialTab = 'profile') {
    refreshProfileModal();
    setProfileTab(initialTab);
    modal.hidden = false;
  }

  function closeProfileHub() {
    modal.hidden = true;
  }

  window.openProfileHub = openProfileHub;
  window.closeProfileHub = closeProfileHub;

  const accBtn = $('#memberAccountButton');
  if (accBtn) {
    accBtn.addEventListener('click', () => {
      const act = window.learnAICloud && window.learnAICloud.actions;
      if (act && act.hasConflict && act.hasConflict()) act.openConflict();
      else openProfileHub();
    });
  }

  $('#profClose').addEventListener('click', closeProfileHub);
  modal.addEventListener('click', (e) => { if (e.target === modal) closeProfileHub(); });

  modal.querySelectorAll('[data-prof-tab]').forEach((b) => {
    b.addEventListener('click', () => setProfileTab(b.dataset.profTab));
  });

  // Photo upload
  const fileInput = $('#profPhotoInput');
  $('#profUploadPhoto').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files && fileInput.files[0];
    fileInput.value = '';
    if (!file) return;
    try {
      const dataUrl = await compressAvatarFile(file);
      const p = getProfilePrefs();
      p.avatar = dataUrl;
      writeMetrics();
      refreshProfileModal();
      toast('Profile picture updated');
    } catch (e) {
      toast(e.message || 'Could not update photo');
    }
  });

  $('#profRemovePhoto').addEventListener('click', () => {
    const p = getProfilePrefs();
    p.avatar = '';
    writeMetrics();
    refreshProfileModal();
    toast('Profile picture removed');
  });

  // Tone swatches
  modal.querySelectorAll('[data-avatar-tone]').forEach((sw) => {
    sw.addEventListener('click', () => {
      const p = getProfilePrefs();
      p.tone = sw.dataset.avatarTone;
      writeMetrics();
      refreshProfileModal();
    });
  });

  // Save profile form
  $('#profSaveForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const p = getProfilePrefs();
    const nextName = ($('#profDisplayName').value || '').trim().slice(0, 80);
    const nextHeadline = ($('#profHeadline').value || '').trim().slice(0, 90);
    metrics.displayName = nextName;
    p.headline = nextHeadline;
    writeMetrics();
    if (nextName && typeof bgApiSync === 'function') {
      bgApiSync('/api/me', 'PATCH', { displayName: nextName });
    }
    refreshProfileModal();
    if (document.body.dataset.view === 'portfolio') renderPortfolio();
    toast('Profile saved');
  });

  // Preferences
  $('#profDailyGoal').addEventListener('change', (e) => {
    metrics.dailyGoal = Number(e.target.value) || 20;
    writeMetrics();
    if ($('#dailyGoalSelect')) $('#dailyGoalSelect').value = String(metrics.dailyGoal);
    if (typeof bgApiSync === 'function') bgApiSync('/api/me', 'PATCH', { dailyGoalMinutes: metrics.dailyGoal });
    dashboard();
    toast('Daily goal set to ' + metrics.dailyGoal + ' min');
  });

  modal.querySelectorAll('[data-font-size]').forEach((b) => {
    b.addEventListener('click', () => {
      const p = getProfilePrefs();
      p.fontSize = b.dataset.fontSize;
      writeMetrics();
      applyProfilePreferences();
      refreshProfileModal();
      toast('Reading size: ' + b.dataset.fontSize);
    });
  });

  $('#profCalmMotion').addEventListener('change', (e) => {
    const p = getProfilePrefs();
    p.calmMotion = e.target.checked;
    writeMetrics();
    applyProfilePreferences();
    toast(p.calmMotion ? 'Calm motion enabled' : 'Smooth animations enabled');
  });

  // Quick links
  modal.querySelectorAll('[data-prof-nav]').forEach((b) => {
    b.addEventListener('click', () => {
      closeProfileHub();
      location.hash = b.dataset.profNav;
    });
  });

  // Cloud & Data actions
  const actions = () => (window.learnAICloud && window.learnAICloud.actions) || null;

  $('#profSyncNow').addEventListener('click', async (e) => {
    const act = actions();
    if (!act || !act.syncNow) { toast('Cloud sync unavailable in local preview'); return; }
    const btn = e.currentTarget;
    btn.disabled = true;
    metricText('profSyncFeedback', 'Syncing with cloud…');
    try {
      const ok = await act.syncNow();
      const stamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      metricText('profSyncState', ok ? 'Cloud connected' : 'Sync pending');
      metricText('profSyncFeedback', ok ? 'Synced at ' + stamp + '.' : 'Sync is pending. Please try again.');
    } catch (err) {
      metricText('profSyncFeedback', err.message || 'Could not reach cloud storage.');
    } finally {
      btn.disabled = false;
    }
  });

  $('#profExportJson').addEventListener('click', () => {
    const act = actions();
    if (act && act.exportBackup) {
      act.exportBackup();
      toast('Workspace backup (.json) downloaded');
    } else {
      const blob = new Blob([JSON.stringify({ format: 'learnai-workspace-v1', exportedAt: new Date().toISOString(), snapshot: {} }, null, 2)], { type: 'application/json' });
      const u = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = u; a.download = 'learnai-workspace.json'; a.click();
      setTimeout(() => URL.revokeObjectURL(u), 1000);
      toast('Workspace backup (.json) downloaded');
    }
  });

  $('#profImportJson').addEventListener('click', () => {
    const act = actions();
    if (act && act.importBackup) {
      act.importBackup((msgText) => metricText('profSyncFeedback', msgText));
    } else {
      toast('Sign in to import a cloud workspace backup');
    }
  });

  $('#profExportPortfolio').addEventListener('click', () => {
    const md = buildPortfolioMarkdown(collectPortfolioSummary());
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const u = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = u; a.download = 'learnai-engineering-portfolio.md'; a.click();
    setTimeout(() => URL.revokeObjectURL(u), 1000);
    toast('Portfolio & notes (.md) exported');
  });

  $('#profSignOut').addEventListener('click', async (e) => {
    const act = actions();
    if (!act || !act.signOut) { toast('Not signed in'); return; }
    const btn = e.currentTarget;
    btn.disabled = true;
    metricText('profSyncFeedback', 'Saving and signing out…');
    try {
      await act.signOut();
    } catch (err) {
      metricText('profSyncFeedback', err.message || 'Could not sign out.');
      btn.disabled = false;
    }
  });
}
