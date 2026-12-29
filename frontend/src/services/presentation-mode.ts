export function isPresentation() {
  return new URLSearchParams(globalThis.location?.search).get('apresentacao') === '1';
}

export function presentationLink() {
  return '?apresentacao=1#dashboard';
}

export function presentationExit() {
  window.location.assign(window.location.pathname + '#inicio');
}
