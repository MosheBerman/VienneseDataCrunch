// Arrests layer (Dec 2026, experimental): people the Vienna criminal police
// reported arresting, pinned at the report's address, charges marked as the
// police's own claims.

describe('Arrests layer (experimental)', () => {
  beforeEach(() => {
    cy.viewport(1280, 800);
    cy.clearLocalStorage();
  });

  it('stays hidden until experiments are shown', () => {
    cy.visitApp();
    cy.get('#layersFab').click();
    cy.get('#expSection').should('not.be.visible');
    cy.get('#setArrests').closest('.setrow').should('have.attr', 'data-stage', 'exp');
  });

  it('turns on with its pins and shows the charge as the police’s claim', () => {
    cy.visitApp('?exp=1');
    cy.get('#layersFab').click();
    cy.get('#setArrests').should('not.be.checked');
    cy.get('#setArrests').check({force: true});
    cy.window().its('localStorage').invoke('getItem', 'lehmann.showArrests').should('eq', '1');
    cy.window({timeout: 20000}).should((win) => {
      expect(win.eval("map.getLayoutProperty('ovl-arrests', 'visibility')")).to.eq('visible');
      expect(win.eval("map.getSource('ov-arrests')._data.features.length")).to.be.at.least(1);
    });
    cy.window().then((win) => {
      win.eval("openOverlayPopup('arrests', map.getSource('ov-arrests')._data.features.find(f => f.properties.name === 'Adele Fussi'))");
    });
    cy.get('.mapboxgl-popup .pp-name').should('contain', 'Adele Fussi');
    cy.get('.mapboxgl-popup .pp-addr').should('contain', 'Türkenstraße 8');
    cy.get('.mapboxgl-popup').should('contain', 'Arrested 12 Aug 1940');
    cy.get('.mapboxgl-popup .pp-arclaim').should('contain', 'not an established fact');
    cy.get('.mapboxgl-popup .pp-swcite').should('contain', 'Yad Vashem');
    cy.get('#setArrests').uncheck({force: true});
    cy.window().should((win) => {
      expect(win.eval("map.getLayoutProperty('ovl-arrests', 'visibility')")).to.eq('none');
    });
  });
});
