const text = (value, field, max = 500, required = false) => {
  if (typeof value !== 'string' || value.length > max || (required && !value.trim()))
    throw new Error(`Please check ${field}.`);
  return value.trim();
};
export function safeUrl(value) {
  if (!value) return '';
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
}
export function validateContent(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    throw new Error('Choose a valid portfolio content file.');
  const output = {};
  output.intro = text(input.intro ?? '', 'intro', 400, true);
  for (const [key, max] of Object.entries({
    name: 80,
    role: 100,
    bio: 2000,
    email: 160,
    availability: 120,
    degree: 120,
    year: 80,
    institution: 160,
    achievement: 180,
    score: 20,
  })) {
    output[key] = text(input[key] ?? '', key, max, ['name', 'role', 'bio', 'email'].includes(key));
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(output.email))
    throw new Error('Enter a valid email address.');
  if (!output.degree && (output.year || output.institution))
    throw new Error('Enter a degree or clear all education fields.');
  if (!output.achievement && output.score)
    throw new Error('Enter an achievement or clear its score.');
  for (const key of ['details', 'links']) {
    const items = input[key] ?? [];
    if (!Array.isArray(items) || items.length > 20)
      throw new Error('Use up to 20 extra ' + key + '.');
    output[key] = items.map((item) => {
      const label = text(item?.label, 'label', 60, true);
      const value = text(item?.value, label, key === 'links' ? 1000 : 180, true);
      if (key === 'links' && !safeUrl(value))
        throw new Error('Enter a valid URL for ' + label + '.');
      return { label, value };
    });
  }
  if (!Array.isArray(input.skills) || !input.skills.length || input.skills.length > 12)
    throw new Error('Add between 1 and 12 skills.');
  output.skills = input.skills.map((skill) => text(skill, 'skill', 60, true));
  for (const key of ['github', 'linkedin', 'resume']) {
    output[key] = text(input[key] ?? '', key, 1000);
    if (output[key] && !safeUrl(output[key]))
      throw new Error(`Use a full https:// or http:// URL for ${key}.`);
  }
  if (!Array.isArray(input.projects) || input.projects.length > 30)
    throw new Error('You can add up to 30 projects.');
  output.projects = input.projects.map((project, i) => {
    if (!project || typeof project !== 'object') throw new Error(`Check project ${i + 1}.`);
    const result = { id: `project-${i + 1}` };
    for (const [key, max] of Object.entries({
      title: 100,
      description: 1800,
      category: 60,
      tags: 180,
      url: 1000,
      github: 1000,
      image: 1000,
    })) {
      result[key] = text(
        project[key] ?? '',
        `project ${i + 1} ${key}`,
        max,
        ['title', 'description'].includes(key),
      );
      if (key === 'image' && result.image === 'portfolio.png') continue;
      if (['url', 'github', 'image'].includes(key) && result[key] && !safeUrl(result[key]))
        throw new Error(`Use a full https:// or http:// URL for project ${i + 1} ${key}.`);
    }
    return result;
  });
  if (/github_pat_[a-z0-9_]+/i.test(JSON.stringify(output)))
    throw new Error('Remove the GitHub token from portfolio fields before saving.');
  return output;
}
