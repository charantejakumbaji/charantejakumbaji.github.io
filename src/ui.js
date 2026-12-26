import {
  createElement,
  Moon,
  Sun,
  ArrowUpRight,
  ArrowUp,
  ArrowDown,
  Mail,
  Menu,
  X,
  GraduationCap,
  Award,
  Plus,
  Pencil,
  Copy,
  Coffee,
  Layers,
  Cpu,
  CodeXml,
  Braces,
  Trash2,
  Download,
  Upload,
  Check,
  Folder,
  ArrowRight,
  Link,
  Settings,
} from 'lucide';

const icons = {
  Moon,
  Sun,
  ArrowUpRight,
  ArrowUp,
  ArrowDown,
  Mail,
  Menu,
  X,
  GraduationCap,
  Award,
  Plus,
  Pencil,
  Copy,
  Coffee,
  Layers,
  Cpu,
  CodeXml,
  Braces,
  Trash2,
  Download,
  Upload,
  Check,
  Folder,
  ArrowRight,
  Link,
  Settings,
};

export const $ = (selector) => document.querySelector(selector);
export const all = (selector) => [...document.querySelectorAll(selector)];
export function icon(name) {
  const key = name.replace(/(^|-)([a-z])/g, (_, prefix, value) => value.toUpperCase());
  return createElement(icons[key], { 'aria-hidden': 'true' });
}
export function el(tag, className, ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
}
export function button(label, symbol, action, style = 'icon-btn') {
  const node = el('button', style, icon(symbol));
  node.type = 'button';
  node.setAttribute('aria-label', label);
  node.title = label;
  node.onclick = action;
  return node;
}
let toastTimer;
export function toast(message) {
  clearTimeout(toastTimer);
  $('#toast').textContent = message;
  toastTimer = setTimeout(() => ($('#toast').textContent = ''), 3200);
}
