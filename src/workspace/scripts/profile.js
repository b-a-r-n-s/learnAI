/* Profile Dropdown Menu & Dedicated Full-Page Settings (#profile) */
const AVATAR_TONES = {
  mint: { bg: 'linear-gradient(135deg, rgba(183,233,201,0.24), rgba(121,203,214,0.16))', border: 'rgba(183,233,201,0.55)', fg: '#b7e9c9' },
  teal: { bg: 'linear-gradient(135deg, rgba(121,203,214,0.26), rgba(88,162,175,0.15))', border: 'rgba(121,203,214,0.55)', fg: '#79cbd6' },
  amber: { bg: 'linear-gradient(135deg, rgba(230,194,122,0.26), rgba(196,154,82,0.15))', border: 'rgba(230,194,122,0.55)', fg: '#e6c27a' },
  forest: { bg: 'linear-gradient(135deg, rgba(134,219,167,0.24), rgba(38,76,54,0.4))', border: 'rgba(134,219,167,0.5)', fg: '#86dba7' },
  slate: { bg: 'linear-gradient(135deg, rgba(198,214,204,0.18), rgba(74,94,82,0.25))', border: 'rgba(152,171,160,0.5)', fg: '#edf3ee' }
};

let activeSettingsSection = 'profile';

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
    const iconSize = sizePx && sizePx > 44 ? 30 : sizePx && sizePx > 30 ? 18 : 15;
    el.innerHTML = '<svg class="ui-icon" style="width:' + iconSize + 'px;height:' + iconSize + 'px" viewBox="0 0 24 24"><use href="#lai-user"></use></svg>';
  }
}

function updateHeaderProfileBadge(name) {
  const clean = typeof name === 'string' ? name.trim() : '';
  renderAvatarInto($('#memberAvatar'), clean, 26);
  renderAvatarInto($('#menuAvatar'), clean, 38);
  const lbl = $('#memberAccountLabel');
  if (lbl) {
    lbl.textContent = (clean && clean !== 'AI Engineer') ? clean.split(/\s+/)[0].slice(0, 14) : 'Account';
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
        resolve(dataUrl.length > 60000 ? canvas.toDataURL('image/jpeg', 0.65) : dataUrl);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function closeProfileMenu() {
  const menu = $('#profileMenu');
  const btn = $('#memberAccountButton');
  if (menu) menu.hidden = true;
  if (btn) btn.setAttribute('aria-expanded', 'false');
}

function setSettingsSection(sec) {
  activeSettingsSection = sec || 'profile';
  const view = $('#profileView');
  if (!view) return;
  view.querySelectorAll('[data-settings-tab]').forEach((b) => {
    const on = b.dataset.settingsTab === activeSettingsSection;
    b.classList.toggle('active', on);
    b.setAttribute('aria-current', on ? 'page' : 'false');
  });
  view.querySelectorAll('[data-settings-panel]').forEach((p) => {
    p.hidden = p.dataset.settingsPanel !== activeSettingsSection;
  });
}

function renderProfileView() {
  const p = getProfilePrefs();
  const summary = collectPortfolioSummary();
  const cloudUser = window.learnAICloud && window.learnAICloud.actions && window.learnAICloud.actions.getUser
    ? window.learnAICloud.actions.getUser()
    : null;
  const emailText = (cloudUser && cloudUser.email) || 'Signed in · Cloud workspace';
  const syncText = $('#memberSyncStatus') ? $('#memberSyncStatus').textContent : 'Cloud connected';

  updateHeaderProfileBadge(summary.learnerName);
  renderAvatarInto($('#settingsAvatarPreview'), summary.learnerName, 76);

  // Anchored dropdown info
  metricText('menuUserName', summary.learnerName || 'AI Engineer');
  metricText('menuUserSub', p.headline || emailText);
  metricText('menuSyncBadge', syncText);

  // Full-page settings fields
  const nameEl = $('#settingsDisplayName');
  if (nameEl && document.activeElement !== nameEl) {
    nameEl.value = summary.learnerName === 'AI Engineer' ? '' : summary.learnerName;
  }
  const headEl = $('#settingsHeadline');
  if (headEl && document.activeElement !== headEl) {
    headEl.value = p.headline || '';
  }
  metricText('settingsEmail', emailText);
  metricText('settingsSyncState', syncText);

  const rmBtn = $('#settingsRemovePhoto');
  if (rmBtn) rmBtn.hidden = !p.avatar;

  document.querySelectorAll('[data-avatar-tone]').forEach((sw) => {
    sw.setAttribute('aria-pressed', String(sw.dataset.avatarTone === p.tone));
  });

  const goalSel = $('#settingsDailyGoal');
  if (goalSel) goalSel.value = String(metrics.dailyGoal || 20);

  document.querySelectorAll('[data-font-size]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.fontSize === p.fontSize));
  });

  const calmCb = $('#settingsCalmMotion');
  if (calmCb) calmCb.checked = Boolean(p.calmMotion);

  setSettingsSection(activeSettingsSection);
}

function wireProfileHub() {
  applyProfilePreferences();
  const btn = $('#memberAccountButton');
  const menu = $('#profileMenu');
  const view = $('#profileView');
  if (!btn || !menu || !view) return;

  const actions = () => (window.learnAICloud && window.learnAICloud.actions) || null;

  function openMenu() {
    renderProfileView();
    menu.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
  }

  window.closeProfileMenu = closeProfileMenu;
  window.openProfileSection = (sec = 'profile') => {
    closeProfileMenu();
    activeSettingsSection = sec;
    if (location.hash === '#profile') {
      renderProfileView();
    } else {
      location.hash = '#profile';
    }
  };

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const act = actions();
    if (act && act.hasConflict && act.hasConflict()) {
      closeProfileMenu();
      act.openConflict();
      return;
    }
    if (menu.hidden) openMenu(); else closeProfileMenu();
  });

  document.addEventListener('click', (e) => {
    if (!menu.hidden && !menu.contains(e.target) && !btn.contains(e.target)) {
      closeProfileMenu();
    }
  });

  // Dropdown actions
  menu.querySelectorAll('[data-menu-section]').forEach((item) => {
    item.addEventListener('click', () => window.openProfileSection(item.dataset.menuSection));
  });

  const menuPortfolio = $('#menuPortfolio');
  if (menuPortfolio) {
    menuPortfolio.addEventListener('click', () => {
      closeProfileMenu();
      location.hash = '#portfolio';
    });
  }

  const runSync = async (triggerBtn) => {
    const act = actions();
    if (!act || !act.syncNow) { toast('Cloud sync unavailable in local preview'); return; }
    if (triggerBtn) triggerBtn.disabled = true;
    metricText('settingsSyncFeedback', 'Syncing with cloud…');
    try {
      const ok = await act.syncNow();
      const stamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      metricText('settingsSyncState', ok ? 'Cloud connected' : 'Sync pending');
      metricText('menuSyncBadge', ok ? 'Cloud connected' : 'Sync pending');
      metricText('settingsSyncFeedback', ok ? 'Synced at ' + stamp + '.' : 'Sync is pending. Please try again.');
      toast(ok ? 'Workspace synced' : 'Sync pending');
    } catch (err) {
      metricText('settingsSyncFeedback', err.message || 'Could not reach cloud storage.');
      toast('Could not sync right now');
    } finally {
      if (triggerBtn) triggerBtn.disabled = false;
    }
  };

  const runSignOut = async (triggerBtn) => {
    const act = actions();
    if (!act || !act.signOut) { toast('Not signed in'); return; }
    if (triggerBtn) triggerBtn.disabled = true;
    try {
      await act.signOut();
    } catch (err) {
      toast(err.message || 'Could not sign out.');
      if (triggerBtn) triggerBtn.disabled = false;
    }
  };

  $('#menuSyncNow').addEventListener('click', (e) => { closeProfileMenu(); runSync(e.currentTarget); });
  $('#menuSignOut').addEventListener('click', (e) => { closeProfileMenu(); runSignOut(e.currentTarget); });

  // Settings sidebar navigation
  view.querySelectorAll('[data-settings-tab]').forEach((tabBtn) => {
    tabBtn.addEventListener('click', () => setSettingsSection(tabBtn.dataset.settingsTab));
  });

  // Photo upload (both button and clicking avatar directly)
  const fileInput = $('#settingsPhotoInput');
  $('#settingsUploadPhoto').addEventListener('click', () => fileInput.click());
  $('#settingsAvatarTrigger').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files && fileInput.files[0];
    fileInput.value = '';
    if (!file) return;
    try {
      const dataUrl = await compressAvatarFile(file);
      const p = getProfilePrefs();
      p.avatar = dataUrl;
      writeMetrics();
      renderProfileView();
      toast('Profile picture updated');
    } catch (err) {
      toast(err.message || 'Could not update photo');
    }
  });

  $('#settingsRemovePhoto').addEventListener('click', () => {
    const p = getProfilePrefs();
    p.avatar = '';
    writeMetrics();
    renderProfileView();
    toast('Profile picture removed');
  });

  // Avatar accent dots
  view.querySelectorAll('[data-avatar-tone]').forEach((dot) => {
    dot.addEventListener('click', () => {
      const p = getProfilePrefs();
      p.tone = dot.dataset.avatarTone;
      writeMetrics();
      renderProfileView();
    });
  });

  // Save profile form
  $('#settingsProfileForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const p = getProfilePrefs();
    const nextName = ($('#settingsDisplayName').value || '').trim().slice(0, 80);
    const nextHeadline = ($('#settingsHeadline').value || '').trim().slice(0, 90);
    metrics.displayName = nextName;
    p.headline = nextHeadline;
    writeMetrics();
    if (nextName && typeof bgApiSync === 'function') {
      bgApiSync('/api/me', 'PATCH', { displayName: nextName });
    }
    renderProfileView();
    toast('Profile saved');
  });

  // Preferences
  $('#settingsDailyGoal').addEventListener('change', (e) => {
    metrics.dailyGoal = Number(e.target.value) || 20;
    writeMetrics();
    if ($('#dailyGoalSelect')) $('#dailyGoalSelect').value = String(metrics.dailyGoal);
    if (typeof bgApiSync === 'function') bgApiSync('/api/me', 'PATCH', { dailyGoalMinutes: metrics.dailyGoal });
    dashboard();
    toast('Daily goal set to ' + metrics.dailyGoal + ' min');
  });

  view.querySelectorAll('[data-font-size]').forEach((b) => {
    b.addEventListener('click', () => {
      const p = getProfilePrefs();
      p.fontSize = b.dataset.fontSize;
      writeMetrics();
      applyProfilePreferences();
      renderProfileView();
      toast('Reading text size: ' + b.dataset.fontSize);
    });
  });

  $('#settingsCalmMotion').addEventListener('change', (e) => {
    const p = getProfilePrefs();
    p.calmMotion = e.target.checked;
    writeMetrics();
    applyProfilePreferences();
    toast(p.calmMotion ? 'Calm motion enabled' : 'Smooth motion enabled');
  });

  // Cloud & Data controls
  $('#settingsSyncNow').addEventListener('click', (e) => runSync(e.currentTarget));
  $('#settingsSignOut').addEventListener('click', (e) => runSignOut(e.currentTarget));

  $('#settingsExportJson').addEventListener('click', () => {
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

  $('#settingsImportJson').addEventListener('click', () => {
    const act = actions();
    if (act && act.importBackup) {
      act.importBackup((msgText) => metricText('settingsSyncFeedback', msgText));
    } else {
      toast('Sign in to import a cloud workspace backup');
    }
  });

  $('#settingsExportPortfolio').addEventListener('click', () => {
    const md = buildPortfolioMarkdown(collectPortfolioSummary());
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const u = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = u; a.download = 'learnai-engineering-portfolio.md'; a.click();
    setTimeout(() => URL.revokeObjectURL(u), 1000);
    toast('Portfolio & notes (.md) exported');
  });

  renderProfileView();
}
