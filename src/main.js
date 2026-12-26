import { validateContent } from './content.js';
import { $, all, button, el, icon, toast } from './ui.js';

all('[data-icon]').forEach((node) => node.replaceWith(icon(node.dataset.icon)));
$('#year').textContent = new Date().getFullYear();
let content;

function theme(dark) {
  document.documentElement.classList.toggle('dark', dark);
  const toggle = $('#theme');
  toggle.title = dark ? 'Switch to light mode' : 'Switch to dark mode';
  toggle.setAttribute('aria-label', toggle.title);
  toggle.replaceChildren(icon(dark ? 'sun' : 'moon'));
  $('meta[name="theme-color"]').content = dark ? '#1b1d18' : '#fbfaf5';
}
try {
  theme(localStorage.getItem('ct-dark') === 'true');
} catch {
  theme(false);
}
$('#theme').onclick = () => {
  const dark = !document.documentElement.classList.contains('dark');
  theme(dark);
  try {
    localStorage.setItem('ct-dark', String(dark));
  } catch {
    /* Storage is optional. */
  }
};

const menu = $('#menu');
const toggle = $('#nav-toggle');
function setMenu(open) {
  menu.classList.toggle('open', open);
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  toggle.replaceChildren(icon(open ? 'x' : 'menu'));
}
toggle.onclick = () => setMenu(!menu.classList.contains('open'));
document.addEventListener('click', (event) => {
  if (menu.classList.contains('open') && !event.composedPath().includes(toggle)) setMenu(false);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && menu.classList.contains('open')) {
    setMenu(false);
    toggle.focus();
  }
});
const navItems = all('#menu a');
function currentSection() {
  const last = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 3;
  const current = last
    ? navItems.at(-1)
    : navItems.findLast((link) => $(link.hash).getBoundingClientRect().top <= 140);
  for (const item of navItems) {
    if (item === current) item.setAttribute('aria-current', 'location');
    else item.removeAttribute('aria-current');
  }
}
window.addEventListener('scroll', currentSection, { passive: true });
window.addEventListener('resize', currentSection);

function external(label, url, style = 'inline') {
  const a = el('a', style, label, icon('arrow-up-right'));
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
}
const initials = (text) =>
  text
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0])
    .join('')
    .toUpperCase();

function skillIcon(skill) {
  const name = skill.toLowerCase();
  if (name === 'python') {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 32 32');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML =
      '<g fill="currentColor" fill-rule="evenodd"><path id="snake" d="M8 8V5Q8 1 15.5 1T23 5V12Q23 15.5 19.5 15.5H12Q7 15.5 7 21V23H5Q1 23 1 16T5 9H16V8ZM12 3.5a1.5 1.5 0 1 0 .01 3 1.5 1.5 0 1 0-.01-3"/></g>';
    const second = svg.querySelector('path').cloneNode();
    second.removeAttribute('id');
    second.setAttribute('transform', 'rotate(180 16 16)');
    svg.querySelector('path').removeAttribute('id');
    svg.firstChild.append(second);
    return svg;
  }
  if (name === 'java') return icon('coffee');
  if (/stack/i.test(name)) return icon('layers');
  if (/iot|things/i.test(name)) return icon('cpu');
  return icon('code-xml');
}
function renderSkills() {
  const items = [];
  content.skills.slice(0, 4).forEach((skill, index) => {
    if (index) items.push(el('span', 'burst'));
    items.push(el('span', 'item', skillIcon(skill), skill));
  });
  $('#ribbon-items').replaceChildren(...items);
  $('#toolkit').replaceChildren(
    ...content.skills.map((skill) => el('div', 'skill', skillIcon(skill), el('span', '', skill))),
  );
}

function tags(project) {
  return el(
    'div',
    'tags',
    ...project.tags
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean)
      .map((tag) => el('span', '', tag)),
  );
}
function projectDetails(project) {
  const dialog = $('#details');
  const close = button('Close project', 'x', () => dialog.close(), 'icon-btn close');
  const title = el('h2', '', project.title);
  title.id = 'detail-title';
  const links = el('div', 'actions');
  if (project.url) links.append(external('Live project', project.url, 'btn primary'));
  if (project.github) links.append(external('Source code', project.github, 'btn outline'));
  dialog.replaceChildren(
    close,
    el('div', 'eyebrow', project.category || 'Project'),
    title,
    tags(project),
    el('p', 'detail-description', project.description),
  );
  if (links.childElementCount) dialog.append(links);
  dialog.showModal();
}
$('#details').onclick = (event) => {
  const box = event.currentTarget.getBoundingClientRect();
  if (
    event.target === event.currentTarget &&
    (event.clientX < box.left ||
      event.clientX > box.right ||
      event.clientY < box.top ||
      event.clientY > box.bottom)
  )
    event.currentTarget.close();
};

function renderProject(project) {
  const open = () => projectDetails(project);
  const art = el('button', 'project-art', initials(project.title));
  art.setAttribute('aria-label', 'View ' + project.title);
  art.onclick = open;
  if (project.image) {
    const img = new Image();
    img.loading = 'lazy';
    img.alt = '';
    img.referrerPolicy = 'no-referrer';
    if (project.image === 'portfolio.png') img.className = 'preview';
    img.onerror = () => img.remove();
    img.src = project.image;
    art.append(img);
  }
  const details = el('button', 'inline', 'Project details', icon('arrow-up-right'));
  details.onclick = open;
  const actions = el('div', 'links', details);
  if (project.url) actions.append(external('Live demo', project.url));
  if (project.github) actions.append(external('Source code', project.github));
  const copy = el(
    'div',
    'project-copy',
    el('div', 'eyebrow', project.category || 'Project'),
    el('h3', '', project.title),
    el('p', '', project.description),
    tags(project),
    actions,
  );
  return el('article', content.projects.length === 1 ? 'project only' : 'project', art, copy);
}

function render(next) {
  content = next;
  const data = { ...content, initials: initials(content.name) };
  for (const field of all('[data-field]')) field.textContent = data[field.dataset.field];
  document.title = content.name + ' — ' + content.role;
  $('meta[property="og:title"]').content = document.title;
  $('meta[name="description"]').content = content.intro;
  $('#study').textContent = [content.year, content.institution].filter(Boolean).join(' · ');
  for (const key of ['availability', 'degree', 'achievement', 'score']) {
    const node = $('[data-field="' + key + '"]');
    (node.closest('.fact, .status') || node).hidden = !content[key];
  }
  all('.fact.extra').forEach((node) => node.remove());
  for (const { label, value } of content.details) {
    $('.facts').append(
      el(
        'article',
        'fact extra',
        el('span', 'square', icon('braces')),
        el('div', '', el('div', 'eyebrow', label), el('h3', '', value)),
      ),
    );
  }
  $('.facts').hidden = !$('.facts .fact:not([hidden])');
  $('.about').classList.toggle('no-facts', $('.facts').hidden);
  all('[data-mail]').forEach(
    (link) => (link.href = 'mailto:' + encodeURIComponent(content.email).replace('%40', '@')),
  );
  for (const row of all('.links#hero-links,.links#socials')) {
    row.replaceChildren();
    for (const [key, label] of [
      ['github', 'GitHub'],
      ['linkedin', 'LinkedIn'],
      ['resume', 'Résumé'],
    ]) {
      if (content[key]) row.append(external(label, content[key]));
    }
    for (const { label, value } of content.links) row.append(external(label, value));
  }
  renderSkills();
  $('#project-grid').replaceChildren(...content.projects.map(renderProject));
  if (!content.projects.length) {
    $('#project-grid').append(
      el('p', 'bio', 'For a walkthrough of my work, ', el('a', 'inline', 'email me.')),
    );
    $('#project-grid a').href = $('#contact a').href;
  }
  currentSection();
}

$('#copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(content.email);
    toast('Email address copied');
  } catch {
    const range = document.createRange();
    range.selectNodeContents($('.email'));
    window.getSelection().removeAllRanges();
    window.getSelection().addRange(range);
    toast('Email selected. Use Copy to save it.');
  }
};

async function start() {
  const response = await fetch('./content.json', { cache: 'no-cache' });
  if (!response.ok) throw new Error('Could not load portfolio content.');
  render(validateContent(await response.json()));
  if (__LOCAL_EDITOR__) {
    const { initEditor } = await import('./editor.js');
    const open = initEditor(() => content, render);
    $('#edit').hidden = false;
    $('#edit-projects').hidden = false;
    $('#edit').onclick = () => open();
    $('#edit-projects').onclick = () => open('work', true);
    const fromHash = () => {
      if (location.hash === '#edit' && !$('#editor').open) open();
    };
    window.addEventListener('hashchange', fromHash);
    fromHash();
  }
}
start().catch((error) => {
  console.error(error);
  $('#toast').textContent = 'Couldn’t load the portfolio. Please reload this page.';
});
