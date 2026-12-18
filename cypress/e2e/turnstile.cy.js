// The Cloudflare Turnstile check sits under the book on the loading
// screen. visitApp() loads the page with Cloudflare's always-pass test key,
// so the check should show, pass on its own, and leave the map usable.

describe('person check (Turnstile)', () => {
  it('shows the check under the book, passes it and opens the map', () => {
    cy.viewport(1280, 800);
    cy.visit('/', {
      onBeforeLoad(win) { win.__TURNSTILE_SITEKEY = '1x00000000000000000000AA'; },
    });
    cy.get('#boot #tsGate').should('be.visible');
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

  it('keeps the loading screen up while the check has not passed', () => {
    cy.viewport(1280, 800);
    // Cloudflare's always-block test key: the check never passes.
    cy.visit('/', {
      onBeforeLoad(win) { win.__TURNSTILE_SITEKEY = '2x00000000000000000000AB'; },
    });
    // Once the data is ready, the spinner and loading line step aside and
    // the book and the check stay on one screen; the map does not open.
    cy.get('#boot', { timeout: 60000 }).should('have.class', 'needcheck').and('have.class', 'mapready');
    cy.wait(1000);
    cy.get('#boot').should('not.have.class', 'gone');
    cy.get('#boot #tsGate').should('be.visible');
    cy.get('#boot .bookwrap').should('be.visible');
    cy.get('#boot > .spin').should('not.be.visible');
  });
});
