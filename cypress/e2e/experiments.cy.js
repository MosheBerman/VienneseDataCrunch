// Experiment, then promote (Dec 2026): the Layers panel's Experimental
// section is hidden until the Research setting or ?exp=1 shows it.

describe('Experimental layers section', () => {
  beforeEach(() => {
    cy.viewport(1280, 800);
    cy.clearLocalStorage();
  });

  it('is hidden by default and shown by the Research setting', () => {
    cy.visitApp();
    cy.get('#layersFab').click();
    cy.get('#expSection').should('not.be.visible');
    cy.get('#setExp').check({force: true});
    cy.window().its('localStorage').invoke('getItem', 'lehmann.showExp').should('eq', '1');
    cy.get('#expSection').scrollIntoView().should('be.visible');
    cy.get('#setExp').uncheck({force: true});
    cy.get('#expSection').should('not.be.visible');
  });

  it('is shown for one visit with ?exp=1', () => {
    cy.visitApp('/?exp=1');
    cy.get('#layersFab').click();
    cy.get('#expSection').scrollIntoView().should('be.visible');
    cy.get('#setExp').should('be.checked');
    cy.window().its('localStorage').invoke('getItem', 'lehmann.showExp').should('eq', null);
  });
});
