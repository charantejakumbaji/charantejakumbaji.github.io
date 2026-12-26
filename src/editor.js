import { $, all, el, icon, button, toast } from './ui.js';
import { validateContent, safeUrl } from './content.js';
import './editor.css';

const editor = $('#editor');
const profiles = [
  ['name', 'Name', 80],
  ['role', 'Role', 100],
  ['availability', 'Availability', 120, 'text', true],
  ['email', 'Email', 160, 'email'],
  ['intro', 'Introduction', 400, 'textarea'],
  ['bio', 'About me', 2000, 'textarea'],
  [
    'skills',
    'Skills, separated by commas',
    750,
    'text',
    false,
    'The first four also appear in the green strip.',
  ],
  ['degree', 'Degree', 120, 'text', true],
  ['year', 'Year of study', 80, 'text', true],
  ['institution', 'College or university', 160, 'text', true],
  ['achievement', 'Achievement', 180, 'text', true],
  ['score', 'Score', 20, 'text', true],
];
const links = [
  ['github', 'GitHub'],
  ['linkedin', 'LinkedIn'],
  ['resume', 'Résumé'],
].map(([key, label]) => [key, label + ' link', 1000, 'url', true]);
const projectFields = [
  ['title', 'Project title', 100],
  ['category', 'Category', 60, 'text', true],
  ['description', 'Description', 1800, 'textarea'],
  ['url', 'Project link', 1000, 'url', true],
  ['github', 'Source code link', 1000, 'url', true],
  ['tags', 'Technologies, separated by commas', 180, 'text', true],
  ['image', 'Screenshot URL', 1000, 'url', true, 'Leave blank to use a monogram.'],
];

export function initEditor(getContent, render, publish) {
  let draft,
    dirty = false,
    saving = false;
  editor.innerHTML = `
    <div class="editor-top">
      <button class="icon-btn close" type="button" aria-label="Close editor"></button>
      <h2 id="editor-title">Edit portfolio</h2>
      <p>${publish ? 'Publishing updates the public portfolio on GitHub Pages.' : 'Local edits stay on this computer. Use the live admin page to publish.'}</p>
    </div>
    <div class="tabs" role="tablist" aria-label="Edit portfolio">
      <button role="tab" id="tab-profile" aria-controls="profile">Profile</button>
      <button role="tab" id="tab-work" aria-controls="work">Projects</button>
      <button role="tab" id="tab-links" aria-controls="links">Links & backup</button>
    </div>
    <form id="edit-form" novalidate>
      <div class="body">
        <div role="tabpanel" id="profile" aria-labelledby="tab-profile">
          <div class="fields"></div>
          <div id="more-details"></div>
        </div>
        <div role="tabpanel" id="work" aria-labelledby="tab-work">
          <div class="list-top"><h3></h3><button type="button" class="btn small outline" id="add-project">Add project</button></div>
          <div id="list"></div>
        </div>
        <div role="tabpanel" id="links" aria-labelledby="tab-links">
          <div class="fields"></div>
          <div id="more-links"></div>
          <h3>Content backup</h3>
          <p>Export your current edits or load a previous content.json file. Review imported content before saving.</p>
          <div class="actions">
            <button class="btn small outline" id="export" type="button">Export JSON</button>
            <button class="btn small outline" id="import" type="button">Import JSON</button>
            <input id="import-file" type="file" accept=".json,application/json" hidden/>
          </div>
        </div>
      </div>
      <div class="save-row"><p role="status"></p><button class="btn primary" type="submit">${publish ? 'Publish changes' : 'Save changes'}</button></div>
    </form>`;
  const form = $('#edit-form');
  const message = $('.save-row p');
  const tabs = all('.tabs button');
  const controls = $('#editor .close');
  controls.append(icon('x'));
  $('#add-project').prepend(icon('plus'));
  $('#export').prepend(icon('download'));
  $('#import').prepend(icon('upload'));
  $('.save-row button').append(icon('check'));
  function status(text, error = false) {
    message.textContent = text;
    message.classList.toggle('error', error);
  }
  function change() {
    dirty = true;
    status('Unsaved changes');
  }
  function close() {
    if (!saving && (!dirty || confirm('Discard unsaved changes?'))) editor.close();
  }
  controls.onclick = close;
  editor.oncancel = (event) => {
    event.preventDefault();
    close();
  };
  window.addEventListener('beforeunload', (event) => {
    if (editor.open && dirty) {
      event.preventDefault();
      event.returnValue = true;
    }
  });
  function select(id) {
    for (const tab of tabs) {
      const active = tab.getAttribute('aria-controls') === id;
      tab.tabIndex = active ? 0 : -1;
      tab.setAttribute('aria-selected', String(active));
      document.getElementById(tab.getAttribute('aria-controls')).hidden = !active;
    }
    $('#editor .body').scrollTop = 0;
  }
  tabs.forEach((tab, i) => {
    tab.onclick = () => select(tab.getAttribute('aria-controls'));
    tab.onkeydown = (e) => {
      if (!['ArrowRight', 'ArrowLeft'].includes(e.key)) return;
      e.preventDefault();
      const next = tabs[(i + (e.key === 'ArrowLeft' ? -1 : 1) + tabs.length) % tabs.length];
      next.click();
      next.focus();
    };
  });
  function fields(record, definitions) {
    return definitions.map(([key, label, max, type = 'text', optional = false, hint]) => {
      const value = record[key] || '';
      const input = el(type === 'textarea' ? 'textarea' : 'input');
      const title = el('span', '', label);
      if (optional) title.append(el('small', '', ' (optional)'));
      if (type !== 'textarea') input.type = type;
      else input.rows = key === 'bio' ? 5 : 3;
      input.maxLength = max;
      input.required = !optional;
      input.value = Array.isArray(value) ? value.join(', ') : value;
      input.dataset.key = key;
      if (type === 'url') input.placeholder = 'https://';
      if (key === 'image' && value === 'portfolio.png') {
        input.type = 'text';
        hint = 'This is the built-in preview. Replace it with an image URL or clear it.';
      }
      input.addEventListener('input', () => {
        input.setCustomValidity('');
        record[key] =
          key === 'skills'
            ? input.value
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean)
            : input.value;
        change();
      });
      const wide = type === 'textarea' || ['skills', 'image', 'tags', 'institution'].includes(key);
      const group = el('label', wide ? 'wide' : '', title, input);
      if (hint) group.append(el('small', '', hint));
      return group;
    });
  }
  function move(index, step) {
    const target = index + step;
    const list = draft.projects;
    [list[index], list[target]] = [list[target], list[index]];
    change();
    projectList(target);
  }
  function projectList(focus) {
    $('.list-top h3').textContent = 'Projects (' + draft.projects.length + ')';
    $('#add-project').disabled = draft.projects.length >= 30;
    const cards = draft.projects.map((project, i) => {
      const up = button('Move project up', 'arrow-up', () => move(i, -1));
      const down = button('Move project down', 'arrow-down', () => move(i, 1));
      up.disabled = i === 0;
      down.disabled = i === draft.projects.length - 1;
      const remove = button('Remove project', 'trash2', () => {
        if (
          (project.title || project.description) &&
          !confirm('Remove this project from the draft?')
        )
          return;
        draft.projects.splice(i, 1);
        change();
        projectList();
        $('#add-project').focus();
      });
      const row = el('div', 'list-top', el('strong', '', 'Project ' + (i + 1)), up, down, remove);
      return el('div', 'edit-card', row, el('div', 'fields', ...fields(project, projectFields)));
    });
    $('#list').replaceChildren(...cards);
    if (!cards.length)
      $('#list').append(el('p', '', 'Add your first project with a title and description.'));
    if (cards[focus]) {
      cards[focus].scrollIntoView({ block: 'nearest', behavior: 'instant' });
      cards[focus].querySelector('input').focus({ preventScroll: true });
    }
  }
  function extras(key) {
    const isLink = key === 'links';
    const noun = isLink ? 'link' : 'detail';
    const group = $('#more-' + key);
    const add = el('button', 'btn small outline', icon('plus'), 'Add ' + noun);
    add.type = 'button';
    add.disabled = draft[key].length >= 20;
    add.onclick = () => {
      draft[key].push({});
      change();
      extras(key);
      group.lastElementChild.querySelector('input').focus();
    };
    group.replaceChildren(el('div', 'list-top', el('h3', '', 'Extra ' + key), add));
    draft[key].forEach((record, i) => {
      const remove = button('Remove ' + noun, 'trash2', () => {
        draft[key].splice(i, 1);
        change();
        extras(key);
        group.querySelector('button').focus();
      });
      group.append(
        el(
          'div',
          'edit-card',
          el('div', 'list-top', el('strong', '', isLink ? 'Profile link' : 'About me'), remove),
          el(
            'div',
            'fields',
            ...fields(record, [
              ['label', isLink ? 'Link label' : 'Detail label', 60],
              [
                'value',
                isLink ? 'Link URL' : 'Detail',
                isLink ? 1000 : 180,
                isLink ? 'url' : 'text',
              ],
            ]),
          ),
        ),
      );
    });
  }
  function populate() {
    $('#profile .fields').replaceChildren(...fields(draft, profiles));
    $('#links .fields').replaceChildren(...fields(draft, links));
    extras('details');
    extras('links');
    projectList();
  }
  function add() {
    if (draft.projects.length >= 30) return status('You can add up to 30 projects.', true);
    draft.projects.unshift({});
    change();
    projectList(0);
    $('#editor .body').scrollTop = 0;
  }
  $('#add-project').onclick = add;
  function open(tab = 'profile', addNew = false) {
    draft = structuredClone(getContent());
    dirty = false;
    status('');
    populate();
    select(tab);
    editor.showModal();
    $('#tab-' + tab).focus();
    if (addNew) add();
  }
  function checked() {
    for (const input of form.querySelectorAll('.fields input,.fields textarea')) {
      const value = input.value.trim();
      input.setCustomValidity('');
      if (input.required && !value) input.setCustomValidity('Please complete this field.');
      if (
        value &&
        (input.type === 'url' || input.dataset.key === 'image') &&
        !safeUrl(value) &&
        !(input.dataset.key === 'image' && value === 'portfolio.png')
      ) {
        input.setCustomValidity('Enter a full https:// or http:// link.');
      }
      if (!input.validity.valid) {
        select(input.closest('[role=tabpanel]').id);
        input.focus();
        input.reportValidity();
        throw new Error(input.validationMessage);
      }
    }
    return validateContent(draft);
  }
  $('#export').onclick = () => {
    try {
      const file = new Blob([JSON.stringify(checked(), null, 2) + '\n'], {
        type: 'application/json',
      });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(file);
      link.download = 'content.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 3000);
    } catch (error) {
      status(error.message, true);
    }
  };
  $('#import').onclick = () => $('#import-file').click();
  $('#import-file').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    e.target.value = '';
    try {
      if (file.size > 750000) throw new Error('Choose a smaller content file.');
      const data = validateContent(JSON.parse(await file.text()));
      if (dirty && !confirm('Replace your unsaved edits with this file?')) return;
      draft = data;
      populate();
      change();
      select('profile');
      status('Imported. Review and save to apply.');
    } catch (error) {
      status(error instanceof SyntaxError ? 'Choose a valid JSON file.' : error.message, true);
    }
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (saving) return;
    try {
      const data = checked();
      saving = true;
      form.inert = true;
      status('Saving…');
      if (publish) {
        await publish(data);
      } else {
        const result = await fetch('./__portfolio/content', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        });
        if (!result.ok) throw new Error((await result.json()).error || 'Could not save changes.');
      }
      dirty = false;
      render(data);
      editor.close();
      if (!publish) toast('Portfolio saved');
    } catch (error) {
      status(error.message, true);
    } finally {
      saving = false;
      form.inert = false;
    }
  };
  editor.onclose = () => {
    if (location.hash === '#edit')
      history.replaceState(null, '', location.pathname + location.search);
  };
  return open;
}
