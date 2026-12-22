// The 3D scene is heavy: it loads once the page can be read.
(() => {
  const files = ['vendor/three.min.js', 'vendor/gltfloader.min.js', 'hero.js'];
  const load = () => files.forEach((src) => document.head.append(Object.assign(document.createElement('script'), { src, async: false })));
  const soon = () => (window.requestIdleCallback ? requestIdleCallback(load, { timeout: 800 }) : setTimeout(load, 200));
  if (document.readyState === 'complete') soon(); else addEventListener('load', soon, { once: true });
})();
