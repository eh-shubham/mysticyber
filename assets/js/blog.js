const BLOG_STORAGE_KEY = 'mysticyber-admin-content-v1';
const blogGrid = document.querySelector('#blog-grid');
const dailyPost = document.querySelector('#daily-post');
const dailyMeta = document.querySelector('#daily-meta');
const dailyTitle = document.querySelector('#daily-title');
const dailyText = document.querySelector('#daily-text');
const dailyLink = document.querySelector('#daily-link');

function safePostId(value) {
  return String(value || 'briefing').replace(/[^a-zA-Z0-9_-]/g, '-');
}

function normalizePosts(posts) {
  return posts.map((post, index) => ({
    id: safePostId(post.id || `post-${index + 1}`),
    title: String(post.title || 'Security briefing'),
    category: String(post.category || 'Security'),
    readTime: String(post.readTime || '1 min read'),
    content: String(post.content || '')
  })).filter((post) => post.content);
}

function readStaticPosts() {
  return normalizePosts(Array.from(document.querySelectorAll('.blog-card')).map((card) => ({
    id: card.id,
    title: card.querySelector('h3')?.textContent || '',
    category: card.dataset.category || 'Security',
    readTime: card.dataset.readTime || '1 min read',
    content: card.querySelector('p')?.textContent || ''
  })));
}

function readStoredPosts() {
  try {
    const stored = localStorage.getItem(BLOG_STORAGE_KEY);
    if (!stored) return [];
    const parsed = JSON.parse(stored);
    return Array.isArray(parsed.posts) ? normalizePosts(parsed.posts) : [];
  } catch {
    return [];
  }
}

function createBlogCard(post) {
  const card = document.createElement('article');
  card.className = 'blog-card reveal';
  card.id = post.id;
  card.dataset.category = post.category;
  card.dataset.readTime = post.readTime;

  const meta = document.createElement('span');
  meta.className = 'blog-meta';
  meta.textContent = `${post.category} · ${post.readTime}`;

  const title = document.createElement('h3');
  title.textContent = post.title;

  const content = document.createElement('p');
  content.textContent = post.content;

  card.append(meta, title, content);
  return card;
}

function renderBlogGrid(posts) {
  blogGrid.replaceChildren();
  posts.forEach((post) => {
    const card = createBlogCard(post);
    if (document.documentElement.classList.contains('js')) card.classList.add('is-visible');
    blogGrid.append(card);
  });
}

function showDailyPost(posts) {
  if (!posts.length || !dailyPost) return;
  const now = new Date();
  const localDay = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
  const post = posts[localDay % posts.length];

  dailyMeta.textContent = `${post.category} · ${post.readTime}`;
  dailyTitle.textContent = post.title;
  dailyText.textContent = post.content;
  dailyLink.href = `#${post.id}`;

  dailyPost.classList.remove('is-updating');
  void dailyPost.offsetWidth;
  dailyPost.classList.add('is-updating');
}

const storedPosts = readStoredPosts();
const initialPosts = storedPosts.length ? storedPosts : readStaticPosts();

if (storedPosts.length) renderBlogGrid(initialPosts);
showDailyPost(initialPosts);

async function loadBackendPosts() {
  try {
    const response = await fetch('/api/public/content');
    if (!response.ok) return;
    const data = await response.json();
    const backendPosts = normalizePosts(data.posts || []);
    if (backendPosts.length) {
      renderBlogGrid(backendPosts);
      showDailyPost(backendPosts);
    }
  } catch {
    return;
  }
}

loadBackendPosts();

window.addEventListener('storage', (event) => {
  if (event.key !== BLOG_STORAGE_KEY) return;
  const updatedPosts = readStoredPosts();
  if (!updatedPosts.length) return;
  renderBlogGrid(updatedPosts);
  showDailyPost(updatedPosts);
});
