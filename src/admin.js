import { connect } from './github.js';
import { initEditor } from './editor.js';
import { $, all, icon } from './ui.js';

all('[data-icon]').forEach((node) => node.replaceWith(icon(node.dataset.icon)));
const input = $('#token');
const login = $('#connect');
let session;
input.value = '';

function dashboard(data) {
  $('#welcome').textContent =
    data.name +
    ' · ' +
    data.projects.length +
    ' ' +
    (data.projects.length === 1 ? 'project' : 'projects');
}
const openEditor = initEditor(
  () => session.content,
  dashboard,
  async (data) => {
    const sha = await session.publish(data);
    $('#commit').href =
      'https://github.com/charantejakumbaji/charantejakumbaji.github.io/commit/' + sha;
    $('#commit').hidden = false;
    $('#result').textContent = 'Saved to main. GitHub Pages will update when deployment finishes.';
  },
);
for (const button of all('[data-tab]')) button.onclick = () => openEditor(button.dataset.tab);

function clear() {
  input.value = '';
  session?.disconnect();
  session = undefined;
  $('#dashboard').hidden = true;
  $('#login').hidden = false;
  $('#commit').hidden = true;
}
$('#logout').onclick = () => {
  clear();
  input.focus();
};
window.addEventListener('pagehide', clear);
window.addEventListener('pageshow', (event) => {
  if (event.persisted) location.reload();
});
input.onkeydown = (event) => {
  if (event.key === 'Enter') login.click();
};
login.onclick = async () => {
  if (window.top !== window.self || !window.isSecureContext) {
    input.value = '';
    $('#problem').textContent = 'Open the admin page directly over HTTPS.';
    return;
  }
  login.disabled = input.disabled = true;
  $('#problem').textContent = '';
  login.textContent = 'Connecting…';
  try {
    const pending = connect(input.value.trim());
    input.value = '';
    session = await pending;
    dashboard(session.content);
    $('#result').textContent =
      'Editing the latest version on main. Choose a section to get started.';
    $('#login').hidden = true;
    $('#dashboard').hidden = false;
    $('[data-tab="work"]').focus();
  } catch (error) {
    clear();
    $('#problem').textContent = error.message;
  } finally {
    login.disabled = input.disabled = false;
    login.replaceChildren('Connect', icon('arrow-right'));
  }
};
