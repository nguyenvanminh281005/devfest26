const VALID_CATEGORIES = ['All', 'Savory', 'Sweet', 'Drinks'];

const state = {
  activeCategory: 'All',
  items: [],
  counts: { All: 0, Savory: 0, Sweet: 0, Drinks: 0 },
  highlightedId: null,
  isLoading: false,
};

const gridEl = document.getElementById('snack-grid');
const filterGroupEl = document.getElementById('filter-group');
const surpriseBtn = document.getElementById('surprise-btn');
const statusBarEl = document.getElementById('status-bar');
const errorBannerEl = document.getElementById('error-banner');
const errorMessageEl = document.getElementById('error-message');
const retryBtn = document.getElementById('retry-btn');

function getInitialCategoryFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const candidate = params.get('category');
  if (candidate && VALID_CATEGORIES.includes(candidate)) {
    return candidate;
  }
  return 'All';
}

function syncCategoryToUrl(category) {
  const url = new URL(window.location.href);
  if (category === 'All') {
    url.searchParams.delete('category');
  } else {
    url.searchParams.set('category', category);
  }
  window.history.replaceState({}, '', url);
}

function renderFilterPills() {
  const buttons = filterGroupEl.querySelectorAll('.filter-pill');
  buttons.forEach((btn) => {
    const category = btn.dataset.category;
    const isActive = category === state.activeCategory;
    btn.classList.toggle('is-active', isActive);
    btn.setAttribute('aria-pressed', String(isActive));

    const countEl = btn.querySelector('.pill-count');
    if (countEl && Object.prototype.hasOwnProperty.call(state.counts, category)) {
      countEl.textContent = String(state.counts[category]);
    }
  });
}

function renderLoadingSkeletons() {
  gridEl.setAttribute('aria-busy', 'true');
  gridEl.innerHTML = Array.from({ length: 3 })
    .map(() => '<div class="skeleton-card" aria-hidden="true"></div>')
    .join('');
}

function showError(message) {
  errorMessageEl.textContent = message;
  errorBannerEl.hidden = false;
  surpriseBtn.disabled = true;
  statusBarEl.textContent = '';
}

function hideError() {
  errorBannerEl.hidden = true;
}

function createSnackCard(item) {
  const article = document.createElement('article');
  article.className = 'snack-card';
  article.dataset.id = item.id;
  article.dataset.category = item.category;

  if (state.highlightedId === item.id) {
    article.classList.add('is-highlighted');
  }

  const media = document.createElement('div');
  media.className = 'card-media';

  const img = document.createElement('img');
  img.className = 'card-image';
  img.src = item.image;
  img.alt = `${item.name} — ${item.englishName}`;
  img.loading = 'eager';
  img.decoding = 'async';

  const categoryBadge = document.createElement('span');
  categoryBadge.className = 'card-category-badge';
  categoryBadge.textContent = item.category;

  const pickBadge = document.createElement('span');
  pickBadge.className = 'pick-badge';
  pickBadge.textContent = "Today's Pick!";

  media.append(img, categoryBadge, pickBadge);

  const body = document.createElement('div');
  body.className = 'card-body';

  const title = document.createElement('h2');
  title.className = 'card-title';
  title.textContent = item.name;

  const subtitle = document.createElement('p');
  subtitle.className = 'card-subtitle';
  subtitle.textContent = item.englishName;

  const description = document.createElement('p');
  description.className = 'card-description';
  description.textContent = item.description;

  const tag = document.createElement('span');
  tag.className = 'card-tag';
  tag.textContent = item.tag;

  body.append(title, subtitle, description, tag);
  article.append(media, body);
  return article;
}

function renderCards() {
  gridEl.setAttribute('aria-busy', 'false');
  gridEl.innerHTML = '';

  const fragment = document.createDocumentFragment();
  for (const item of state.items) {
    fragment.appendChild(createSnackCard(item));
  }
  gridEl.appendChild(fragment);

  surpriseBtn.disabled = state.items.length === 0;
}

function pickRandomSnack(items, previousId) {
  if (!items || items.length === 0) {
    return null;
  }
  if (items.length === 1) {
    return items[0];
  }

  const pool = items.filter((item) => item.id !== previousId);
  const candidates = pool.length > 0 ? pool : items;
  const randomIndex = Math.floor(Math.random() * candidates.length);
  return candidates[randomIndex];
}

function recordRumAction(name, context) {
  if (window.DD_RUM && typeof window.DD_RUM.addAction === 'function') {
    window.DD_RUM.addAction(name, context);
  }
}

function getDatadogRumCdnUrl(site) {
  const siteMap = {
    'datadoghq.com': 'us1',
    'us3.datadoghq.com': 'us3',
    'us5.datadoghq.com': 'us5',
    'datadoghq.eu': 'eu1',
    'ap1.datadoghq.com': 'ap1',
    'ap2.datadoghq.com': 'ap2',
  };
  const regionPath = siteMap[site] || 'us1';
  return `https://www.datadoghq-browser-agent.com/${regionPath}/v6/datadog-rum.js`;
}

async function initDatadogRum() {
  try {
    const res = await fetch('/rum-config', { headers: { Accept: 'application/json' } });
    if (!res.ok) {
      return;
    }
    const cfg = await res.json();
    if (!cfg || !cfg.enabled || !cfg.applicationId || !cfg.clientToken) {
      return;
    }

    const script = document.createElement('script');
    script.src = getDatadogRumCdnUrl(cfg.site);
    script.async = true;
    script.onload = () => {
      if (!window.DD_RUM || typeof window.DD_RUM.init !== 'function') {
        return;
      }
      window.DD_RUM.init({
        applicationId: cfg.applicationId,
        clientToken: cfg.clientToken,
        site: cfg.site || 'datadoghq.com',
        service: cfg.service || 'snack-quest-web',
        env: cfg.env || 'production',
        version: cfg.version || '1.0.0',
        sessionSampleRate: 100,
        sessionReplaySampleRate: 100,
        trackUserInteractions: true,
        trackResources: true,
        trackLongTasks: true,
        defaultPrivacyLevel: 'allow',
        allowedTracingUrls: [window.location.origin],
      });
      if (typeof window.DD_RUM.startSessionReplayRecording === 'function') {
        window.DD_RUM.startSessionReplayRecording();
      }
    };
    document.head.appendChild(script);
  } catch {
    // Non-blocking: app still works normally if RUM config fails
  }
}

function handleSurpriseMe() {
  const chosen = pickRandomSnack(state.items, state.highlightedId);
  if (!chosen) {
    return;
  }

  state.highlightedId = chosen.id;

  const cards = gridEl.querySelectorAll('.snack-card');
  let chosenCard = null;

  cards.forEach((card) => {
    const isMatch = card.dataset.id === chosen.id;
    card.classList.remove('is-highlighted');
    if (isMatch) {
      // Force reflow so the highlight pop animation replays cleanly
      void card.offsetWidth;
      card.classList.add('is-highlighted');
      chosenCard = card;
    }
  });

  statusBarEl.textContent = `✦ Surprise pick (${state.activeCategory}): ${chosen.name} — ${chosen.englishName}!`;
  recordRumAction('surprise_me', {
    category: state.activeCategory,
    snack_id: chosen.id,
    snack_name: chosen.name,
  });

  if (chosenCard) {
    chosenCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

async function fetchSnacks(category) {
  state.isLoading = true;
  state.activeCategory = category;
  state.highlightedId = null;
  statusBarEl.textContent = '';
  hideError();
  renderFilterPills();
  renderLoadingSkeletons();
  surpriseBtn.disabled = true;

  const query = category === 'All' ? '' : `?category=${encodeURIComponent(category)}`;

  try {
    const response = await fetch(`/get${query}`, {
      headers: { Accept: 'application/json' },
    });

    if (!response.ok) {
      let detail = `Server returned HTTP ${response.status}.`;
      try {
        const body = await response.json();
        if (body && body.error) {
          detail = body.error;
        }
      } catch {
        // Ignore JSON parse failure on non-JSON error responses
      }
      throw new Error(detail);
    }

    const data = await response.json();
    if (!data || !Array.isArray(data.items) || !data.counts) {
      throw new Error('Unexpected response format from /get.');
    }

    state.items = data.items;
    state.counts = data.counts;
    renderFilterPills();
    renderCards();
  } catch (error) {
    state.items = [];
    gridEl.setAttribute('aria-busy', 'false');
    gridEl.innerHTML = '';
    showError(error instanceof Error ? error.message : 'Unable to reach the server.');
  } finally {
    state.isLoading = false;
  }
}

filterGroupEl.addEventListener('click', (event) => {
  const button = event.target.closest('.filter-pill');
  if (!button || state.isLoading) {
    return;
  }

  const nextCategory = button.dataset.category;
  if (!nextCategory || !VALID_CATEGORIES.includes(nextCategory)) {
    return;
  }

  if (nextCategory === state.activeCategory && state.items.length > 0 && errorBannerEl.hidden) {
    return;
  }

  syncCategoryToUrl(nextCategory);
  recordRumAction('filter_category', { category: nextCategory });
  fetchSnacks(nextCategory);
});

surpriseBtn.addEventListener('click', handleSurpriseMe);

retryBtn.addEventListener('click', () => {
  recordRumAction('retry_fetch', { category: state.activeCategory });
  fetchSnacks(state.activeCategory);
});

// Boot
initDatadogRum();
const initialCategory = getInitialCategoryFromUrl();
fetchSnacks(initialCategory);
