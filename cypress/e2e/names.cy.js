// Names printed with "Sara" or "Israel" (Dec 2026, experimental).

describe('Names printed with Sara or Israel', () => {
  beforeEach(() => {
    cy.viewport(1280, 800);
    cy.clearLocalStorage();
  });

  it('shows the year in view and follows the year picker', () => {
    cy.visitApp('/?exp=1');
    cy.get('#layersFab').click();
    cy.get('#expRows #setNames').should('exist');
    cy.get('#setNames').check({force: true});
    cy.window({timeout: 30000}).should(win => {
      expect(win.eval(`!!map.getLayer('nm') && map.getLayoutProperty('nm', 'visibility')`)).to.eq('visible');
      expect(win.eval(`map.getSource('nm')._data.features.length`)).to.be.greaterThan(0);
    });
    cy.window().then(win => win.eval(`map.getSource('nm')._data.features.length`)).then(n1938 => {
      cy.get('#yrPick').select('1940', {force: true});
      cy.get('#boot', {timeout: 60000}).should('have.class', 'gone');
      cy.window().should(win => {
        expect(win.eval(`map.getSource('nm')._data.features.length`)).to.be.greaterThan(n1938 * 3);
      });
    });
    cy.get('#setNames').uncheck({force: true});
    cy.window().then(win => {
      expect(win.eval(`map.getLayoutProperty('nm', 'visibility')`)).to.eq('none');
    });
  });
});
