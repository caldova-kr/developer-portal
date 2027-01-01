import '@testing-library/jest-dom';

// jsdom has none, and the panel of AI Assistants measures itself.
window.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
