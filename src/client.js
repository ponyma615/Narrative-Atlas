(() => {
  const $ = (s) => document.querySelector(s);
  const all = (s) => Array.from(document.querySelectorAll(s));
  const { searchIndex: articles, collections } = window.atlas;
  const search = createSearch(articles);
  const cards = new Map(all('.card').map((c) => [c.dataset.id, c]));
  const input = $('.search input'),
    sort = $('.sort select'),
    panel = $('#filters');
  const activeFilters = new Map();
  let page = '',
    key = '',
    slide = 0,
    previous = '',
    lastScope = '',
    previousScroll = 0;
  const store = (key, value) => {
    try {
      localStorage.setItem('atlas.' + key, value);
    } catch {}
  };
  function read(key) {
    try {
      return new Set(JSON.parse(localStorage.getItem('atlas.' + key) || '[]'));
    } catch {
      return new Set();
    }
  }
  const saved = read('saved'),
    seen = read('read');
  // The casting guide is now part of the Wildermyth case study.
  for (const [name, ids] of [['saved', saved], ['read', seen]]) {
    if (ids.delete('casting')) {
      ids.add('wildermyth');
      store(name, JSON.stringify([...ids]));
    }
  }
  function paintSaved() {
    for (const b of all('[data-save]')) {
      const id = b.dataset.save,
        yes = saved.has(id),
        label = yes ? '取消收藏' : '收藏';
      b.setAttribute('aria-pressed', String(yes));
      b.title = label;
      b.setAttribute('aria-label', label + ' ' + articles.find((a) => a.id === id).title);
      if (b.querySelector('span')) b.querySelector('span').textContent = yes ? '已收藏' : '收藏';
    }
  }
  for (const button of all('[data-save]'))
    button.onclick = () => {
      const id = button.dataset.save;
      if (saved.has(id)) saved.delete(id);
      else saved.add(id);
      store('saved', JSON.stringify([...saved]));
      paintSaved();
      if (page === 'saved') list();
    };
  function toggleNav(open) {
    $('nav').classList.toggle('open', open);
    $('#menu').setAttribute('aria-expanded', String(open));
  }
  $('#menu').onclick = () => toggleNav(!$('nav').classList.contains('open'));
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#menu')) toggleNav(false);
  });
  $('#theme').onclick = () => {
    const root = document.documentElement;
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    store('theme', root.dataset.theme);
  };
  const slides = all('.slide');
  function changeSlide(direction) {
    slide = (slide + direction + slides.length) % slides.length;
    slides.forEach((s, i) => (s.hidden = slide !== i));
    $('#slide-no').textContent = String(slide + 1).padStart(2, '0');
    $('.track i').style.width = ((slide + 1) / slides.length) * 100 + '%';
  }
  all('.slider button').forEach((b, i) => (b.onclick = () => changeSlide(i ? 1 : -1)));
  changeSlide(0);
  function filters(open) {
    panel.hidden = !open;
    $('#filter').setAttribute('aria-expanded', String(open));
  }
  $('#filter').onclick = () => filters(panel.hidden);
  const controls = all('[data-field]');
  const extraControls = all('#filters [data-field]');
  for (const button of controls)
    button.onclick = () => {
      const { field, value } = button.dataset;
      const values = activeFilters.get(field) || new Set();
      if (field === 'kind') {
        values.clear();
        if (value) values.add(value);
      } else if (values.has(value)) values.delete(value);
      else values.add(value);
      if (values.size) activeFilters.set(field, values);
      else activeFilters.delete(field);
      list();
    };
  function clearFilters() {
    activeFilters.clear();
    list();
  }
  $('#clear').onclick = clearFilters;
  sort.onchange = list;
  function hasValue(article, field, value) {
    const data = article[field];
    return Array.isArray(data) ? data.includes(value) : String(data) === value;
  }
  function matches(article, except) {
    for (const [field, values] of activeFilters) {
      if (field !== except && ![...values].some((value) => hasValue(article, field, value)))
        return false;
    }
    return true;
  }
  function updateFilters(candidates, total) {
    // Count alternatives within each row, respecting the other rows.
    const pools = new Map();
    for (const button of controls) {
      const { field, value } = button.dataset;
      const selected = activeFilters.get(field);
      const pressed = value ? Boolean(selected?.has(value)) : !selected;
      button.setAttribute('aria-pressed', String(pressed));
      if (!pools.has(field)) pools.set(field, candidates.filter((a) => matches(a, field)));
      const pool = pools.get(field);
      const count = value ? pool.filter((a) => hasValue(a, field, value)).length : pool.length;
      if (field === 'kind') {
        button.querySelector('small').textContent = count;
      } else {
        button.disabled = !pressed && !count;
      }
    }
    const extras = extraControls.filter((b) => b.getAttribute('aria-pressed') === 'true');
    $('#filter span').textContent = extras.length ? ' · ' + extras.length : '';
    $('#applied').replaceChildren(...extras.map((button) => {
      const remove = document.createElement('button');
      remove.textContent = button.dataset.value + ' ×';
      remove.setAttribute('aria-label', '移除筛选 ' + button.dataset.value);
      remove.onclick = () => button.click();
      return remove;
    }));
    $('#feedback').hidden = !activeFilters.size && page !== 'search';
    $('#feedback span').textContent = '共 ' + total + ' 篇';
    $('#clear').hidden = !activeFilters.size;
  }
  function list() {
    const query = page === 'search' ? key : '';
    const rank = search(query);
    const subset = collections[key]?.ids;
    const game = articles.find((a) => a.id === key)?.game;
    const candidates = articles.filter((a) => {
      if (query && !rank.get(a.id)) return false;
      if (page === 'saved' && !saved.has(a.id)) return false;
      if (page === 'topic' && !subset.includes(a.id)) return false;
      if (page === 'game' && game !== a.game) return false;
      return true;
    });
    const visible = candidates.filter((a) => matches(a));
    const compare = {
      recent: (a, b) => b.date.localeCompare(a.date) || a.order - b.order,
      oldest: (a, b) => a.date.localeCompare(b.date) || b.order - a.order,
      match: (a, b) => rank.get(b.id) - rank.get(a.id),
      year: (a, b) => b.year - a.year,
      length: (a, b) => b.minutes - a.minutes,
    };
    visible.sort(compare[sort.value]);
    for (const card of cards.values()) card.hidden = true;
    for (const a of visible) {
      const card = cards.get(a.id);
      card.hidden = false;
      const method = a.methods.find((v) => activeFilters.get('methods')?.has(v) || v === query);
      card.querySelector('.concept').textContent = method ?? a.tags[0] ?? a.topics[0];
      card.querySelector('.viewed').hidden = !seen.has(a.id);
      $('#cards').append(card);
    }
    updateFilters(candidates, visible.length);
    $('#empty').hidden = visible.length > 0;
    const filteredOut = candidates.length > 0 && activeFilters.size > 0;
    $('#empty h2').textContent = filteredOut ? '当前筛选条件下没有文章'
      : page === 'saved' ? '点击文章上的书签，保存想读的内容'
      : '没有找到相关文章，试试其他关键词';
    $('#empty button span').textContent = filteredOut ? '清除筛选' : '查看全部文章';
    $('#empty button').onclick = filteredOut ? clearFilters : home;
  }
  function home() {
    activeFilters.clear();
    filters(false);
    sort.value = 'recent';
    if (location.hash === '#/' || !location.hash) {
      list();
      scrollTo(0, 0);
    } else location.hash = '#/';
  }
  for (const a of all('a[href="#/"]'))
    a.onclick = (e) => {
      e.preventDefault();
      home();
    };
  const title = 'Narrative Atlas · 游戏叙事设计知识库';
  function navigate() {
    const old = page;
    const raw = location.hash.slice(2).split('/');
    page = raw[0] || 'home';
    try {
      key = decodeURIComponent(raw[1] || '');
    } catch {
      key = '';
    }
    if ((page === 'article' || page === 'game') && key === 'casting') {
      key = 'wildermyth';
      history.replaceState(null, '', '#/' + page + '/' + key);
    }
    const item = articles.find((a) => a.id === key);
    const topic = collections[key];
    if ((page === 'game' && !item?.game) || (page === 'article' && !item) || (page === 'topic' && !topic?.ids))
      page = 'home';
    const isReader = page === 'article';
    const directory = page === 'games' || page === 'topics';
    const scope = location.hash || '#/';
    const fromSearch = lastScope.startsWith('#/search/');
    const keepFilters = (old === 'home' && page === 'search') ||
      (old === 'search' && (page === 'home' || page === 'search'));
    if (!isReader && scope !== lastScope) {
      if (!keepFilters) {
        activeFilters.clear();
        filters(false);
      }
      if (page !== 'search' || !fromSearch) sort.value = page === 'search' ? 'match' : 'recent';
    }
    if (!isReader) lastScope = scope;
    const current = { game: 'games', topic: 'topics', search: 'home' }[page] || page;
    for (const a of all('nav a')) a.classList.toggle('active', a.dataset.page === current);
    if (input.value.trim() !== (page === 'search' ? key : ''))
      input.value = page === 'search' ? key : '';
    $('.hero').hidden = page !== 'home';
    $('#library').hidden = isReader || directory;
    $('#directory').hidden = !directory;
    $('#game-grid').hidden = page !== 'games';
    $('#topic-grid').hidden = page !== 'topics';
    $('#intro').hidden = isReader || page === 'home';
    $('.sort [value="match"]').hidden = page !== 'search';
    for (const reader of all('.reader')) reader.hidden = !isReader || reader.id !== 'read-' + key;
    document.body.classList.toggle('reading', isReader);
    const names = {
      games: '游戏索引',
      topics: '专题阅读',
      saved: '我的收藏',
      game: item?.game,
      topic: topic?.title,
      article: item?.title,
      search: '搜索「' + key + '」',
    };
    document.title = names[page] ? names[page] + ' · Narrative Atlas' : title;
    $('#intro h1').textContent = names[page] || '';
    $('#intro p').textContent = page === 'topic' ? topic.intro : page === 'game' ? item.english : '';
    $('#intro button').hidden = !['topic', 'game'].includes(page);
    $('#intro button span').textContent = names[current];
    $('#intro button').onclick = () => (location.hash = '#/' + current);
    if (isReader) {
      seen.add(key);
      store('read', JSON.stringify([...seen]));
      if (old !== 'article') previous = lastScope || '#/';
    } else if (!directory) list();
    scrollTo(0, old === 'article' && scope === previous ? previousScroll : 0);
    updateProgress();
  }
  document.addEventListener('click', (e) => {
    if (e.target.closest('a[href^="#/article/"]') && page !== 'article') previousScroll = scrollY;
  });
  for (const b of all('.reader .back')) b.onclick = () => (location.hash = previous || '#/');
  for (const toggle of all('.toc-toggle'))
    toggle.onclick = () => {
      toggle.setAttribute('aria-expanded', String(toggle.getAttribute('aria-expanded') !== 'true'));
    };
  for (const b of all('[data-jump]'))
    b.onclick = () => {
      const container = b.closest('.reader');
      container.querySelector('.toc-toggle').setAttribute('aria-expanded', 'false');
      const dest =
        b.dataset.jump === 'references'
          ? container.querySelector('.refs')
          : container.querySelector('#' + CSS.escape(b.dataset.jump));
      if (!dest) return;
      const longJump = Math.abs(dest.getBoundingClientRect().top) > innerHeight * 2;
      const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
      dest.scrollIntoView({ behavior: longJump || reduceMotion ? 'instant' : 'smooth' });
    };
  function updateProgress() {
    if (page !== 'article') return;
    $('#progress').style.width =
      Math.min(100, (scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)) * 100) +
      '%';
    const article = $('.reader:not([hidden])');
    const sections = article.querySelectorAll('.prose h2,.refs');
    let active = 0;
    sections.forEach((el, i) => {
      if (el.getBoundingClientRect().top < 160) active = i;
    });
    article
      .querySelectorAll('[data-jump]')
      .forEach((b, i) => b.classList.toggle('active', i === active));
  }
  window.addEventListener('scroll', updateProgress, { passive: true });
  function query() {
    const value = input.value.trim();
    const hash = value ? '#/search/' + encodeURIComponent(value) : '#/';
    if (page === 'search') history.replaceState(null, '', hash);
    else history.pushState(null, '', hash);
    navigate();
  }
  input.oninput = (e) => {
    if (!e.isComposing) query();
  };
  input.oncompositionend = query;
  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      input.focus();
      input.select();
    }
    if (e.key === 'Escape') {
      toggleNav(false);
      filters(false);
      if (page === 'search') {
        e.preventDefault();
        input.value = '';
        query();
      }
      input.blur();
    }
    if (e.key === 'Enter' && document.activeElement === input && !e.isComposing) {
      input.blur();
      if (page === 'search') $('#cards article:not([hidden]) a')?.focus();
    }
  });
  $('footer button').onclick = () => scrollTo({ top: 0, behavior: 'smooth' });
  window.addEventListener('hashchange', navigate);
  history.scrollRestoration = 'manual';
  paintSaved();
  navigate();
})();
