import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { liquidGradient, hueForTheme } from '../js/liquid-gradient.js';

const pages = [
  ['index.html', readFileSync(new URL('../index.html', import.meta.url), 'utf8')],
  ['en/index.html', readFileSync(new URL('../en/index.html', import.meta.url), 'utf8')],
];

const css = readFileSync(new URL('../css/project.css', import.meta.url), 'utf8');
const script = readFileSync(new URL('../script.js', import.meta.url), 'utf8');
const shaderModule = readFileSync(new URL('../js/liquid-gradient.js', import.meta.url), 'utf8');

test('the module stays importable without a DOM and exports the backdrop factory', () => {
  assert.equal(typeof liquidGradient, 'function');
  assert.equal(typeof hueForTheme, 'function');
});

test('without WebGL the backdrop declines to nothing instead of throwing', () => {
  assert.equal(liquidGradient({ getContext: () => null }), null);
});

test('every theme maps to its own hue shift, unknown themes fall back to light', () => {
  assert.equal(typeof hueForTheme('dark'), 'number');
  assert.notEqual(hueForTheme('dark'), hueForTheme('light'));
  assert.equal(hueForTheme('синяя'), hueForTheme('light'));
});

for (const [name, html] of pages) {
  test(`${name} carries a decorative canvas for the gradient`, () => {
    assert.match(html, /<canvas[^>]*class="ids__liquid"[^>]*aria-hidden="true">/);
  });
}

test('the canvas is a fixed backdrop that cannot intercept clicks', () => {
  const rule = css.match(/\.ids__liquid\s*\{[^}]*\}/)?.[0] ?? '';

  assert.ok(rule, 'project.css has no .ids__liquid rule');
  assert.match(rule, /position:\s*fixed/);
  assert.match(rule, /pointer-events:\s*none/);
});

test('the backdrop is dimmed harder on the light theme than on the dark one', () => {
  const light = +css.match(/\.ids__liquid\s*\{[^}]*opacity:\s*([\d.]+)/s)?.[1];
  const dark = +css.match(/html\.dark\s+\.ids__liquid\s*\{[^}]*opacity:\s*([\d.]+)/s)?.[1];

  assert.ok(Number.isFinite(light), 'no light-theme opacity for the backdrop');
  assert.ok(Number.isFinite(dark), 'no dark-theme opacity for the backdrop');
  assert.ok(light < dark, `light ${light} must be dimmer than dark ${dark}`);
});

test('script.js wires the backdrop into init and follows the theme', () => {
  assert.match(script, /import \{ liquidGradient, hueForTheme \}/);
  assert.match(script, /backdrop\?\.setHue\(hueForTheme\(theme\)\)/);
});

test('the shader fades its dark areas out instead of painting them grey', () => {
  /* Тёмные участки нейросети — большая часть кадра. Непрозрачными они
     превращают светлую тему в серую грязь, поэтому финальная строка шейдера
     отдаёт яркость в альфу. */
  assert.match(shaderModule, /gl_FragColor\s*=\s*vec4\(\s*c\s*\*\s*a\s*,\s*a\s*\)/);
  assert.match(shaderModule, /float a\s*=\s*smoothstep\(/);
});
