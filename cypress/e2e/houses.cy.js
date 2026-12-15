// Deportees per house (Dec 2026, experimental): circles sized by how many
// people on the transport lists may have lived at an address.

describe('Deportees per house', () => {
  beforeEach(() => {
    cy.viewport(1280, 800);
    cy.clearLocalStorage();
  });

  it('lives in the Experimental section and draws one circle per house', () => {
    cy.visitApp('/?exp=1');
    cy.get('#layersFab').click();
    cy.get('#expRows #setHouses').should('exist');
    cy.get('#setHouses').check({force: true});
    cy.window().its('localStorage').invoke('getItem', 'lehmann.showHouses').should('eq', '1');
    cy.window({timeout: 30000}).should(win => {
      expect(win.eval(`!!map.getLayer('hp') && map.getLayoutProperty('hp', 'visibility')`)).to.eq('visible');
      expect(win.eval(`map.getSource('hp')._data.features.length`)).to.be.greaterThan(0);
    });
    cy.get('#setHouses').uncheck({force: true});
    cy.window().then(win => {
      expect(win.eval(`map.getLayoutProperty('hp', 'visibility')`)).to.eq('none');
    });
  });
});
