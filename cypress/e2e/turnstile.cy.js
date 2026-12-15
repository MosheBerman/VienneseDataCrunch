// The Cloudflare Turnstile check at the door. visitApp() loads the page
// with Cloudflare's always-pass test key, so the gate should show, pass on
// its own, and leave the map usable.

describe('person check (Turnstile)', () => {
  it('shows the check, passes it and opens the map', () => {
    cy.viewport(1280, 800);
    cy.visit('/', {
      onBeforeLoad(win) { win.__TURNSTILE_SITEKEY = '1x00000000000000000000AA'; },
    });
    cy.get('#tsGate').should('be.visible');
    // Turnstile now draws its frame inside a shadow root, so check that the
    // script loaded and drew into the box rather than looking for an iframe.
    cy.window({ timeout: 30000 }).its('turnstile').should('exist');
    cy.get('#tsWidget', { timeout: 30000 }).should(($w) => {
      expect($w[0].childNodes.length + ($w[0].shadowRoot ? 1 : 0)).to.be.greaterThan(0);
    });
    cy.get('#tsGate', { timeout: 60000 }).should('not.exist');
    cy.window().then((win) => {
      expect(+win.localStorage.getItem('lehmann.turnstile')).to.be.greaterThan(0);
    });
    cy.get('#boot', { timeout: 60000 }).should('have.class', 'gone');
  });
});
